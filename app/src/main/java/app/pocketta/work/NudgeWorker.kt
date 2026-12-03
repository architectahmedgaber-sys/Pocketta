package app.pocketta.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import app.pocketta.ai.AiConfig
import app.pocketta.core.Money
import app.pocketta.core.Nudges
import app.pocketta.data.Repo
import app.pocketta.data.Source
import app.pocketta.data.TxType
import app.pocketta.i18n.Tr
import app.pocketta.notify.Notifier
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.util.concurrent.TimeUnit

/**
 * Every evening at 8: Miqrish's nudges. Everything is worked out on the phone from the user's own numbers (no AI call, no cost).
 * Each kind is sent at most once per period and can be switched off. Tapping one opens Miqrish with the question ready (nothing is sent until the user sends it).
 */
class NudgeWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val ctx = applicationContext
        if (!app.pocketta.ai.AiKey.has(ctx)) return Result.success()
        val repo = Repo.get(ctx)
        val p = repo.prefs()
        if (!p.onboarded) return Result.success()
        val cfg = AiConfig(ctx)
        val ar = p.lang == Tr.AR
        val today = LocalDate.now()
        val todayDay = today.toEpochDay()
        val rows = repo.dao.txns(todayDay - 30, todayDay + 1)
        val spending = rows.filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY }

        if (cfg.nudgeOn(Nudges.NO_LOG) && cfg.nudgeLast(Nudges.NO_LOG) != today.toString()) {
            val firstUse = ctx.packageManager.getPackageInfo(ctx.packageName, 0).firstInstallTime
            val daysUsed = ((System.currentTimeMillis() - firstUse) / 86_400_000L).toInt()
            if (Nudges.noLog(rows.count { it.epochDay == todayDay }, daysUsed)) {
                cfg.setNudgeLast(Nudges.NO_LOG, today.toString())
                Notifier.nudge(
                    ctx, 1, if (ar) "لسه مسجلتش حاجة النهارده" else "Nothing recorded today",
                    if (ar) "صرفت حاجة النهارده؟ اكتبها لمقرش في ثانيتين." else "Did you spend anything today? Tell Miqrish in two seconds.",
                    if (ar) "صرفت النهارده " else "Today I spent ",
                )
            }
        }

        val month = YearMonth.from(today).toString()
        if (cfg.nudgeOn(Nudges.BUDGET) && cfg.nudgeLast(Nudges.BUDGET) != month) {
            val h = repo.home()
            val b = h.budget
            // Share of the month's money that is gone or set apart: what is available is what is left of the budget.
            val freeNow = h.free.coerceAtLeast(0.0)
            if (Nudges.budgetNearlyGone(b.budget, freeNow, b.daysLeft)) {
                cfg.setNudgeLast(Nudges.BUDGET, month)
                Notifier.nudge(
                    ctx, 2, if (ar) "الحر قرب يخلص" else "Your free money is nearly gone",
                    if (ar) "فاضل ${Money.short(freeNow)} حر من فلوس الشهر، وفاضل ${b.daysLeft} يوم. تحب نشوف إيه اللي خد الفلوس؟"
                    else "Only ${Money.short(freeNow)} is free this month and ${b.daysLeft} days are left. Want to see where it went?",
                    if (ar) "إيه أكتر حاجة خدت فلوس الشهر ده؟" else "What took most of my money this month?",
                )
            }
        }

        if (cfg.nudgeOn(Nudges.UNUSUAL) && cfg.nudgeLast(Nudges.UNUSUAL) != today.toString()) {
            val perDay = spending.groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
            val todayTotal = perDay[todayDay] ?: 0.0
            val before = (todayDay - 30 until todayDay).map { perDay[it] ?: 0.0 }
            if (Nudges.unusualDay(todayTotal, before)) {
                cfg.setNudgeLast(Nudges.UNUSUAL, today.toString())
                val usual = before.filter { it > 0 }.average()
                Notifier.nudge(
                    ctx, 3, if (ar) "مصروف النهارده أعلى من العادة" else "Spending today is above usual",
                    if (ar) "صرفت ${Money.fmt(todayTotal)} النهارده، والعادي حوالي ${Money.fmt(usual)}." else "You spent ${Money.fmt(todayTotal)} today; a usual day is about ${Money.fmt(usual)}.",
                    if (ar) "إيه اللي صرفته النهارده؟" else "What did I spend on today?",
                )
            }
        }
        return Result.success()
    }

    companion object {
        fun schedule(context: Context) {
            val now = LocalDateTime.now()
            var next = now.toLocalDate().atTime(20, 0)
            if (!next.isAfter(now)) next = next.plusDays(1)
            val req = PeriodicWorkRequestBuilder<NudgeWorker>(24, TimeUnit.HOURS)
                .setInitialDelay(Duration.between(now, next).toMinutes(), TimeUnit.MINUTES).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork("miqrish-nudge", ExistingPeriodicWorkPolicy.KEEP, req)
        }
    }
}
