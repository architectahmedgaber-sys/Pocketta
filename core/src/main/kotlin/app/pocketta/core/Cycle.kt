package app.pocketta.core

import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit

/** A budget cycle ("month"): [start] inclusive, [nextStart] exclusive. */
data class Cycle(val start: LocalDate, val nextStart: LocalDate) {
    val end: LocalDate get() = nextStart.minusDays(1)
    val lengthDays: Int get() = ChronoUnit.DAYS.between(start, nextStart).toInt()

    /** Days left including [today]. On the last day of the cycle this is 1. */
    fun daysLeftIncluding(today: LocalDate): Int = ChronoUnit.DAYS.between(today, nextStart).toInt().coerceAtLeast(1)

    /** Days until the plan renews (the day the next cycle starts). */
    fun daysToRenewal(today: LocalDate): Int = ChronoUnit.DAYS.between(today, nextStart).toInt().coerceAtLeast(0)

    /** 1-based index of [today] in the cycle. */
    fun dayIndex(today: LocalDate): Int = ChronoUnit.DAYS.between(start, today).toInt() + 1

    fun contains(date: LocalDate): Boolean = !date.isBefore(start) && date.isBefore(nextStart)

    fun days(): List<LocalDate> = (0 until lengthDays).map { start.plusDays(it.toLong()) }

    fun previous(startDay: Int): Cycle = CycleMath.cycleFor(start.minusDays(1), startDay)

    fun next(startDay: Int): Cycle = CycleMath.nextCycle(this, startDay)
}

object CycleMath {
    /**
     * The days (epoch days) the salary arrived, oldest first. A month starts on such a day and lasts until the next one.
     * Before the first one the months follow the calendar (the day chosen in settings). Set from the saved settings.
     */
    @Volatile private var arrivals: LongArray = LongArray(0)

    fun setArrivals(days: List<Long>) { arrivals = days.distinct().sorted().toLongArray() }
    fun arrivalDays(): List<Long> = arrivals.toList()

    /** "123,456" as saved in the settings, tolerant of junk. */
    fun parseArrivals(text: String): List<Long> = text.split(',', ' ', ';').mapNotNull { it.trim().toLongOrNull() }
    fun formatArrivals(days: List<Long>): String = days.distinct().sorted().joinToString(",")

    /** The cycle start date in [month]: the chosen day, or the last day of the month if it is shorter. */
    fun startIn(month: YearMonth, startDay: Int): LocalDate {
        val day = startDay.coerceIn(1, 31).coerceAtMost(month.lengthOfMonth())
        return month.atDay(day)
    }

    /** The calendar month a month that started on [start] is named after: the one whose start day is nearest. */
    fun labelMonth(start: LocalDate, startDay: Int): YearMonth {
        val m = YearMonth.from(start)
        return listOf(m.minusMonths(1), m, m.plusMonths(1)).minByOrNull { Math.abs(ChronoUnit.DAYS.between(startIn(it, startDay), start)) }!!
    }

    /** When the salary is expected after a month that started on [start]: the start day of the month after the one it is named after. */
    fun expectedNext(start: LocalDate, startDay: Int): LocalDate {
        var d = startIn(labelMonth(start, startDay).plusMonths(1), startDay)
        if (!d.isAfter(start)) d = startIn(YearMonth.from(start).plusMonths(1), startDay)
        if (!d.isAfter(start)) d = start.plusDays(1)
        return d
    }

    private fun calendarCycle(today: LocalDate, startDay: Int): Cycle {
        val thisMonth = YearMonth.from(today)
        val startThisMonth = startIn(thisMonth, startDay)
        return if (!today.isBefore(startThisMonth)) {
            Cycle(startThisMonth, startIn(thisMonth.plusMonths(1), startDay))
        } else {
            Cycle(startIn(thisMonth.minusMonths(1), startDay), startThisMonth)
        }
    }

    /**
     * The cycle that contains [today]. Once a salary arrival is saved, a month starts the day the salary arrived and ends the day before the next arrival.
     * If the next salary has not arrived by the day it was expected, the month keeps going (its end moves to tomorrow every day).
     */
    fun cycleFor(today: LocalDate, startDay: Int): Cycle {
        val a = arrivals
        if (a.isEmpty()) return calendarCycle(today, startDay)
        val t = today.toEpochDay()
        val first = a[0]
        if (t < first) {
            val c = calendarCycle(today, startDay)
            return if (c.nextStart.toEpochDay() > first) Cycle(c.start, LocalDate.ofEpochDay(first)) else c
        }
        var i = 0
        while (i + 1 < a.size && a[i + 1] <= t) i++
        val start = LocalDate.ofEpochDay(a[i])
        if (i + 1 < a.size) return Cycle(start, LocalDate.ofEpochDay(a[i + 1]))
        val next = expectedNext(start, startDay)
        return Cycle(start, if (next.isAfter(today)) next else today.plusDays(1))
    }

    /**
     * The month after [c]. Before the next salary has arrived it is only a guess: it starts where [c] ends and lasts until the day
     * the salary after it is expected.
     */
    fun nextCycle(c: Cycle, startDay: Int): Cycle {
        val a = arrivals
        if (a.isEmpty() || c.nextStart.toEpochDay() <= a.last()) return cycleFor(c.nextStart, startDay)
        return Cycle(c.nextStart, expectedNext(c.nextStart, startDay))
    }

    /** True when the last salary arrival is saved, today is past the day the next salary was expected, and it has not arrived. */
    fun salaryLateDays(today: LocalDate, startDay: Int): Int {
        val a = arrivals
        if (a.isEmpty() || today.toEpochDay() < a.last()) return 0
        val expected = expectedNext(LocalDate.ofEpochDay(a.last()), startDay)
        return ChronoUnit.DAYS.between(expected, today).toInt().coerceAtLeast(0)
    }

    /** The day the next salary is expected (null before any arrival is saved). */
    fun expectedArrival(startDay: Int): LocalDate? = arrivals.lastOrNull()?.let { expectedNext(LocalDate.ofEpochDay(it), startDay) }

    /** Whether [day] is a day a saved salary arrival started a month. */
    fun isArrival(day: LocalDate): Boolean = arrivals.contains(day.toEpochDay())
}
