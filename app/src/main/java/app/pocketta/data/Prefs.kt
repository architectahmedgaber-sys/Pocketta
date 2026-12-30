package app.pocketta.data

import app.pocketta.core.WealthLog
import app.pocketta.core.WealthPoint

/** App settings, stored as rows in the database so one backup file holds everything. */
data class Prefs(
    val onboarded: Boolean = false,
    val cycleStart: Int = 1,
    val baseCurrency: String = "EGP",
    /** Country picked in the app (old data has none: read from the currency, Egypt for EGP). */
    val country: String = "",
    val salary: Double = 0.0,
    val salaryDay: Int = 1,
    val salaryWallet: Long = 0,
    /** 1.43.1: the cycle (its start day) whose salary has not arrived yet, so it is not recorded by itself. */
    val salaryHeld: Long = 0,
    /** 1.44.0: the days (epoch days, "a,b,c") the salary arrived. A month starts on such a day. Empty = calendar months. */
    val cycleStarts: String = "",
    val savingsPerMonth: Double = 0.0,
    val lock: Boolean = false,
    /** Seconds the app stays unlocked after you leave it (0, 30, 60, 300). */
    val lockGrace: Int = 0,
    /** Hide the app in the recent-apps list and block screenshots (only while the lock is on). */
    val secureScreen: Boolean = false,
    val remindHour: Int = 9,
    val budgetAlert: Boolean = true,
    /** Extra currencies with a manual rate to the base currency, e.g. USD -> 50.5 */
    val rates: Map<String, Double> = emptyMap(),
    val lastCategory: Long = 0,
    val lastWallet: Long = 0,
    /** OFF, DAILY or WEEKLY */
    val autoBackup: String = "OFF",
    val backupUri: String = "",
    val lastBackup: Long = 0,
    val backupReminder: Boolean = true,
    /** Use the daily rates from the internet (your own rates still win). */
    val autoRates: Boolean = true,
    /** Currencies picked from the online list, e.g. USD, EUR. */
    val autoCurrencies: List<String> = listOf("USD", "EUR", "SAR"),
    val onlineRates: Map<String, Double> = emptyMap(),
    /** Gold price per gram in the base currency, by karat ("24", "21", "18"). */
    val gold: Map<String, Double> = emptyMap(),
    val ratesUpdated: String = "",
    val ratesFetchedAt: Long = 0,
    val updateCheckedAt: Long = 0,
    val updateVersion: String = "",
    val updateUrl: String = "",
    /** AUTO (follow the phone), LIGHT or DARK. */
    val theme: String = "AUTO",
    /** EN or AR. */
    val lang: String = "EN",
    /** A morning notification with today's number and the dollar and gold. */
    val morning: Boolean = true,
    val goalName: String = "",
    val goalAmount: Double = 0.0,
    val goalSaved: Double = 0.0,
    /** Extra savings goals besides the main one above. */
    val goals: List<app.pocketta.core.SavingsGoal> = emptyList(),
    /** Everything put into the piggy bank, and taken out, with the day. */
    val piggy: List<app.pocketta.core.PiggyEntry> = emptyList(),
    /** Yesterday's rates and gold, to show an up or down arrow. */
    val prevOnlineRates: Map<String, Double> = emptyMap(),
    val prevGold: Map<String, Double> = emptyMap(),
    /** Gold you bought, to show profit or loss against today's price. */
    val goldBuys: List<app.pocketta.core.GoldBuy> = emptyList(),
    /** At the end of the month, suggest moving what is left into the savings goal. */
    val monthEndReminder: Boolean = true,
    /** What to do with the money left at the end of the month: ASK, PIGGY or CARRY. */
    val monthEndMode: String = "ASK",
    /** The amount (FIXED) or percent (PCT) that goes to the piggy bank at the end of the month. */
    val monthEndValue: Double = 0.0,
    /** The month (its start day) whose end was already answered. */
    val monthEndDone: Long = 0,
    /** Money carried over into a month: "startDay=amount;...". */
    val carries: String = "",
    /** Total of everything you own, saved once a day, for the wealth view. */
    val wealthHistory: List<WealthPoint> = emptyList(),
    /** The last price-rise alert sent, "cycleStartDay:category", so each one is sent once. */
    val riseAlerted: String = "",
    /** The newest version a notification was already shown for, so each release notifies once. */
    val updateNotified: String = "",
    /** Switches for each kind of notification (all on by default). */
    val notifyDue: Boolean = true,
    val notifyGameya: Boolean = true,
    val notifyRise: Boolean = true,
    val notifyUpdate: Boolean = true,
    /** Monthly amount to put in the piggy bank (0 = no target). */
    val piggyTarget: Double = 0.0,
    /** Automatic piggy bank: a fixed amount or a share of the salary, asked after the salary arrives. */
    val piggyAuto: Double = 0.0,
    val piggyAutoPct: Double = 0.0,
    /** Start day of the cycle that was already answered. */
    val piggyAutoDone: Long = 0,
    /** Optional boxes on the add screen. */
    val addNeed: Boolean = false,
    val addHow: Boolean = false,
    val addWhere: Boolean = false,
    /** Tell me when a category passes its monthly limit. */
    val limitAlert: Boolean = true,
    /** "cycleStartDay|id:level,id:level": the levels (80 near, 100 over) already announced this cycle. Old "day|id,id" counts as level 100. */
    val limitAlerted: String = "",
    /** Suggest an expense from bank text messages (off until you turn it on and allow it). */
    val smsSuggest: Boolean = false,
    /** Recent message fingerprints, so one message is suggested once. */
    val smsSeen: String = "",
    /** The "read bank messages?" offer on Today was answered (yes or not now), so it is not shown again. */
    val smsOffered: Boolean = false,
    /** Raises: from this month on (year*12+month-1) the salary is this much. */
    val salarySteps: Map<Int, Double> = emptyMap(),
    /** What a normal month of everyday living costs, for the month plan. */
    val livingBase: Double = 0.0,
    /** A different living cost for one month only. */
    val livingOverrides: Map<Int, Double> = emptyMap(),
    /** Monthly amount kept apart for household shopping (0 = none). */
    val household: Double = 0.0,
    /** Friday summary written by the user's own AI key: the Friday (epoch day) it is for, and the text. */
    val weeklyAiWeek: Long = 0,
    val weeklyAiText: String = "",
    val weeklyAiOn: Boolean = true,
    /** 1.34: gentle alerts on Today (spending pace, small spending that adds up). */
    val gentleAlerts: Boolean = true,
    /** Money kept apart by hand for things coming. */
    val reserves: List<app.pocketta.core.Reserve> = emptyList(),
    /** Categories moved to another spending layer by hand. */
    val tiers: Map<Long, app.pocketta.core.Tier> = emptyMap(),
    /** State of each gentle alert ("cycleStart|firstDay|closed"), one device only. */
    val paceAlert: String = "",
    val leakAlert: String = "",
    /** Dollar and gold prices saved once a day, to compare what was spent in dollars and gold. One device only. */
    val priceLog: List<app.pocketta.core.PriceSnap> = emptyList(),
    /** 1.35: when each wallet was matched with the real balance or corrected (one device only). */
    val reconciles: List<app.pocketta.core.ReconcileEntry> = emptyList(),
    /** 1.35: repeat suggestions the person dismissed ("key|amount"), and expenses they said are not exceptional (one device only). */
    val repeatDismissed: Set<String> = emptySet(),
    val exceptionalDismissed: Set<Long> = emptySet(),
) {
    fun rateOf(currency: String): Double =
        if (currency == baseCurrency) 1.0 else rates[currency] ?: (if (autoRates) onlineRates[currency] else null) ?: 1.0

    /** Change since yesterday, as a fraction (0.01 = up 1%), or null when yesterday's price isn't known. */
    fun rateChange(currency: String): Double? {
        val now = onlineRates[currency] ?: return null
        val before = prevOnlineRates[currency] ?: return null
        return (now - before) / before
    }

    fun goldChange(karat: String): Double? {
        val now = gold[karat] ?: return null
        val before = prevGold[karat] ?: return null
        return (now - before) / before
    }

    fun isManual(currency: String): Boolean = rates.containsKey(currency)

    val currencies: List<String>
        get() = (listOf(baseCurrency) + rates.keys.sorted() +
            (if (autoRates) autoCurrencies.filter { onlineRates.containsKey(it) } else emptyList())).distinct()

    companion object {
        fun from(rows: List<SettingRow>): Prefs {
            val m = rows.associate { it.key to it.value }
            fun d(k: String, def: Double) = m[k]?.toDoubleOrNull() ?: def
            fun i(k: String, def: Int) = m[k]?.toIntOrNull() ?: def
            fun l(k: String, def: Long) = m[k]?.toLongOrNull() ?: def
            fun b(k: String, def: Boolean) = m[k]?.toBooleanStrictOrNull() ?: def
            return Prefs(
                onboarded = b("onboarded", false),
                cycleStart = i("cycleStart", 1),
                baseCurrency = (m["baseCurrency"] ?: "EGP").also { app.pocketta.core.Money.setCurrency(it) },
                country = m["country"].orEmpty(),
                salary = d("salary", 0.0),
                salaryDay = i("salaryDay", 1),
                salaryWallet = l("salaryWallet", 0),
                salaryHeld = l("salaryHeld", 0),
                cycleStarts = (m["cycleStarts"].orEmpty()).also { app.pocketta.core.CycleMath.setArrivals(app.pocketta.core.CycleMath.parseArrivals(it)) },
                savingsPerMonth = d("savingsPerMonth", 0.0),
                lock = b("lock", false),
                lockGrace = i("lockGrace", 0),
                secureScreen = b("secureScreen", false),
                remindHour = i("remindHour", 9),
                budgetAlert = b("budgetAlert", true),
                rates = parseRates(m["rates"].orEmpty()),
                lastCategory = l("lastCategory", 0),
                lastWallet = l("lastWallet", 0),
                autoBackup = m["autoBackup"] ?: "OFF",
                backupUri = m["backupUri"].orEmpty(),
                lastBackup = l("lastBackup", 0),
                backupReminder = b("backupReminder", true),
                autoRates = b("autoRates", true),
                autoCurrencies = m["autoCurrencies"]?.split(',')?.map { it.trim() }?.filter { it.isNotEmpty() } ?: listOf("USD", "EUR", "SAR"),
                onlineRates = parseRates(m["onlineRates"].orEmpty()),
                gold = parseRates(m["gold"].orEmpty()),
                ratesUpdated = m["ratesUpdated"].orEmpty(),
                ratesFetchedAt = l("ratesFetchedAt", 0),
                updateCheckedAt = l("updateCheckedAt", 0),
                updateVersion = m["updateVersion"].orEmpty(),
                updateUrl = m["updateUrl"].orEmpty(),
                theme = m["theme"] ?: "AUTO",
                lang = m["lang"] ?: "EN",
                morning = b("morning", true),
                goalName = m["goalName"].orEmpty(),
                goalAmount = d("goalAmount", 0.0),
                goalSaved = d("goalSaved", 0.0),
                goals = app.pocketta.core.GoalList.parse(m["goals"].orEmpty()),
                piggy = app.pocketta.core.Piggy.parse(m["piggy"].orEmpty()),
                prevOnlineRates = parseRates(m["prevOnlineRates"].orEmpty()),
                prevGold = parseRates(m["prevGold"].orEmpty()),
                goldBuys = app.pocketta.core.Gold.parse(m["goldBuys"].orEmpty()),
                monthEndReminder = b("monthEndReminder", true),
                monthEndMode = app.pocketta.core.MonthEnd.mode(m["monthEndMode"].orEmpty()),
                monthEndDone = l("monthEndDone", 0),
                monthEndValue = d("monthEndValue", 0.0),
                carries = m["carries"].orEmpty(),
                wealthHistory = WealthLog.parse(m["wealthHistory"].orEmpty()),
                riseAlerted = m["riseAlerted"].orEmpty(),
                updateNotified = m["updateNotified"].orEmpty(),
                notifyDue = b("notifyDue", true),
                notifyGameya = b("notifyGameya", true),
                notifyRise = b("notifyRise", true),
                notifyUpdate = b("notifyUpdate", true),
                piggyTarget = d("piggyTarget", 0.0),
                piggyAuto = d("piggyAuto", 0.0),
                piggyAutoPct = d("piggyAutoPct", 0.0),
                piggyAutoDone = l("piggyAutoDone", 0),
                addNeed = b("addNeed", false),
                addHow = b("addHow", false),
                addWhere = b("addWhere", false),
                limitAlert = b("limitAlert", true),
                limitAlerted = m["limitAlerted"].orEmpty(),
                smsSuggest = b("smsSuggest", false),
                smsSeen = m["smsSeen"].orEmpty(),
                smsOffered = b("smsOffered", false),
                salarySteps = app.pocketta.core.MonthValues.parse(m["salarySteps"].orEmpty()),
                livingBase = d("livingBase", 0.0),
                livingOverrides = app.pocketta.core.MonthValues.parse(m["livingOverrides"].orEmpty()),
                household = d("household", 0.0),
                weeklyAiWeek = l("weeklyAiWeek", 0),
                weeklyAiText = m["weeklyAiText"].orEmpty(),
                weeklyAiOn = b("weeklyAiOn", true),
                gentleAlerts = b("gentleAlerts", true),
                reserves = app.pocketta.core.Reserves.parse(m["reserves"].orEmpty()),
                tiers = app.pocketta.core.Tiers.parse(m["tiers"].orEmpty()),
                paceAlert = m["paceAlert"].orEmpty(),
                leakAlert = m["leakAlert"].orEmpty(),
                priceLog = app.pocketta.core.Power.parse(m["priceLog"].orEmpty()),
                reconciles = app.pocketta.core.Reconcile.parse(m["reconciles"].orEmpty()),
                repeatDismissed = m["repeatDismissed"].orEmpty().split('\n').filter { it.isNotBlank() }.toSet(),
                exceptionalDismissed = m["exceptionalDismissed"].orEmpty().split(',').mapNotNull { it.trim().toLongOrNull() }.toSet(),
            )
        }

        fun parseRates(s: String): Map<String, Double> = s.split(';').mapNotNull {
            val parts = it.split('=')
            val rate = parts.getOrNull(1)?.toDoubleOrNull()
            if (parts.size == 2 && parts[0].isNotBlank() && rate != null && rate > 0) parts[0].trim().uppercase() to rate else null
        }.toMap()

        fun formatRates(m: Map<String, Double>): String = m.entries.joinToString(";") { "${it.key}=${it.value}" }
    }
}
