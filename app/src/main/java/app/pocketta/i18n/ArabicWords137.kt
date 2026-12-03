package app.pocketta.i18n

/** Arabic for the texts of the 1.37 redesign. */
object ArabicWords137 {
    val rules: List<Pair<Regex, String>> = listOf(
        Regex("""Paid (\S+) · (\S+) left""") to "اتدفع @1 · باقي @2",
        Regex("""Income (\S+)""") to "الدخل @1",
    )

    val words: Map<String, String> = mapOf(
        "Free this month" to "الحر هذا الشهر",
        "Spend it without touching bills or reserved money" to "تصرفه من غير ما تلمس الالتزامات ولا المحجوز",
        "Available minus reserved. Spend it freely without touching your commitments or plans." to "المتاح ناقص المحجوز. تصرفه براحتك من غير ما تلمس التزاماتك أو خططك.",
        "All the money you really have now in your wallets and accounts." to "كل فلوسك الموجودة فعلاً دلوقتي في المحافظ والحسابات.",
        "What is left until the end of the month after the commitments you have not paid yet." to "اللي فاضل لآخر الشهر بعد الالتزامات اللي لسه ما اتدفعتش.",
        "Money kept apart for something coming (a trip, a gift, a month of orders). It comes off the free money until you really spend it." to "فلوس محجوزة لحاجة جاية (سفر، هدية، طلبات الشهر). بتتخصم من الحر لحد ما تصرفها فعلاً.",
        "Actual balance" to "الرصيد الفعلي",
        "Accounts & wallets" to "المحافظ والحسابات",
        "Categories & tags" to "الفئات والوسوم",
        "Goals & saving" to "الأهداف والادخار",
        "Reports & insights" to "التقارير والرؤى",
        "Look & settings" to "المظهر والإعدادات",
        "Search every screen and setting" to "دوّر في كل الشاشات والإعدادات",
        "Available, free and reserved explained with numbers" to "شرح المتاح والحر والمحجوز بالأرقام",
        "Understood" to "فهمت:",
        "Change anything below, then save." to "عدّل أي حاجة بالضغط عليها وبعدين احفظ.",
        "This month in layers" to "الشهر في ٣ طبقات",
        "Actual spending" to "صرف فعلي",
        "Fixed commitments" to "التزامات ثابتة",
        "Everyday spending so far" to "صرفك العادي لحد دلوقتي",
        "Set apart for what is coming" to "محجوز للي جاي",
        "What is left to spend" to "لسه ما اتحجزش",
        "Free" to "الحر",
        "More insights ›" to "رؤى أكتر ›",
        "Hide insights" to "إخفاء الرؤى",
        "By status" to "بالحالة",
        "By provider" to "بالجهة",
        "Calendar and coming months" to "التقويم والشهور الجاية",
        "Coming in 5 days" to "قريب (لحد ٥ أيام)",
        "Later this month" to "لسه",
        "Write it like you speak" to "اكتب زي ما بتتكلم",
        "Examples: taxi 80 · coffee 100 · rent 4000 on the 1st" to "أمثلة: «تاكسي 80» · «coffee 100» · «إيجار 4000 أول الشهر»",
        "Quick repeat" to "تكرار سريع",
        "🎤 Voice" to "🎤 صوت",
        "Receipt" to "فاتورة",
        "Review before saving" to "راجع قبل الحفظ",
        "Save and add another" to "احفظ وأضف تاني",
        "Optional details" to "تفاصيل اختيارية",
        "Need or want, tags, one-off, how and where" to "ضروري ولا رفاهية، وسوم، استثنائي، دفعت إزاي وفين",
        "Next bill" to "الالتزام الجاي",
    )
}
