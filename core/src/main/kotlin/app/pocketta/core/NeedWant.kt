package app.pocketta.core

/** How much of the spending was marked "need" and how much "want". Only for looking at; it changes no balance or budget. */
object NeedWant {
    data class Split(val need: Double, val want: Double, val unmarked: Double) {
        val total: Double get() = need + want + unmarked
        /** Nothing was marked, so there is nothing to show. */
        val any: Boolean get() = need > 0.0 || want > 0.0
        fun percent(part: Double): Int = if (total <= 0.0) 0 else Math.round(part / total * 100).toInt()
    }

    /** [items]: (need flag "NEED", "WANT" or anything else for unmarked, amount). */
    fun split(items: List<Pair<String, Double>>): Split = Split(
        need = items.filter { it.first == "NEED" }.sumOf { it.second },
        want = items.filter { it.first == "WANT" }.sumOf { it.second },
        unmarked = items.filter { it.first != "NEED" && it.first != "WANT" }.sumOf { it.second },
    )
}
