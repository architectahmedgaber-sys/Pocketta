package app.pocketta.ai

import android.content.Context
import app.pocketta.core.Miqrish
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * What Miqrish keeps on this phone besides the key (the key is kept encrypted by the key store): the things it learned about the user,
 * and the last chat. A private file, not part of the database, so backups and exports never contain it.
 */
class AiConfig(context: Context) {
    private val sp = context.applicationContext.getSharedPreferences("pocketta_ai", Context.MODE_PRIVATE)

    /** Things Miqrish learned about you ("koshary = Food"), sent with every message so it gets to know you. */
    fun notes(): List<Miqrish.Note> = Miqrish.Notes.parse(sp.getString("notes", ""))
    private fun saveNotes(n: List<Miqrish.Note>) { sp.edit().putString("notes", Miqrish.Notes.serialize(n)).apply() }
    fun addNote(text: String) = saveNotes(Miqrish.Notes.add(notes(), text, LocalDate.now()))
    fun removeNote(index: Int) = saveNotes(Miqrish.Notes.remove(notes(), index))
    fun editNote(index: Int, text: String) = saveNotes(Miqrish.Notes.edit(notes(), index, text))
    fun clearNotes() { sp.edit().remove("notes").apply() }

    /** The last chat, so closing the app does not lose it. Only the words are kept (see [AiHistory]). */
    fun chat(): List<AiMsg> = AiHistory.fromJson(sp.getString("chat", ""))
    fun saveChat(history: List<AiMsg>) { sp.edit().putString("chat", AiHistory.toJson(history)).apply() }
    fun clearChat() { sp.edit().remove("chat").apply() }

    // ---------- Settings that only Miqrish uses ----------

    /** Use Google's online speech service for the microphone (the audio goes to Google). On by default because it understands Arabic much better; switch it off to use only the phone's own recognition. */
    var googleVoice: Boolean
        get() = sp.getBoolean("google_voice", true)
        set(v) { sp.edit().putBoolean("google_voice", v).apply() }

    /** The evening nudges (all computed on the phone, no AI call). Each one has its own switch; all on by default. */
    fun nudgeOn(kind: String): Boolean = sp.getBoolean("nudge_$kind", true)
    fun setNudge(kind: String, on: Boolean) { sp.edit().putBoolean("nudge_$kind", on).apply() }
    /** The last day/month a nudge was sent, so each one is sent at most once per period. */
    fun nudgeLast(kind: String): String = sp.getString("nudge_last_$kind", "").orEmpty()
    fun setNudgeLast(kind: String, v: String) { sp.edit().putString("nudge_last_$kind", v).apply() }
}

data class ToolCall(val id: String, val name: String, val args: JSONObject)
data class ToolResult(val callId: String, val name: String, val content: String)

sealed class AiMsg {
    /** [imageB64] is a receipt photo (JPEG, base64). It is sent once and is never saved with the chat. */
    data class User(val text: String, val imageB64: String? = null) : AiMsg()
    data class Assistant(val text: String, val calls: List<ToolCall>) : AiMsg()
    data class Results(val results: List<ToolResult>) : AiMsg()
}

/** Saving the chat: the user's and Miqrish's words, plus the tool calls and results so the thread stays valid for the next message. */
object AiHistory {
    private const val MAX_MESSAGES = 60

    fun toJson(history: List<AiMsg>): String {
        val a = JSONArray()
        for (m in history.takeLast(MAX_MESSAGES)) a.put(
            when (m) {
                is AiMsg.User -> JSONObject().put("u", m.text)
                is AiMsg.Assistant -> JSONObject().put("a", m.text).put("c", JSONArray().also { c -> m.calls.forEach { c.put(JSONObject().put("i", it.id).put("n", it.name).put("x", it.args)) } })
                is AiMsg.Results -> JSONObject().put("r", JSONArray().also { r -> m.results.forEach { r.put(JSONObject().put("i", it.callId).put("n", it.name).put("t", it.content)) } })
            }
        )
        return a.toString()
    }

    /** Reads a saved chat. The result starts at a user message (so no tool result is left without its call), or is empty when the text is unreadable. */
    fun fromJson(s: String?): List<AiMsg> {
        if (s.isNullOrBlank()) return emptyList()
        return try {
            val a = JSONArray(s)
            val out = ArrayList<AiMsg>()
            for (i in 0 until a.length()) {
                val o = a.getJSONObject(i)
                when {
                    o.has("u") -> out += AiMsg.User(o.getString("u"))
                    o.has("a") -> out += AiMsg.Assistant(o.getString("a"), o.getJSONArray("c").let { c -> (0 until c.length()).map { j -> c.getJSONObject(j).let { x -> ToolCall(x.getString("i"), x.getString("n"), x.getJSONObject("x")) } } })
                    o.has("r") -> out += AiMsg.Results(o.getJSONArray("r").let { r -> (0 until r.length()).map { j -> r.getJSONObject(j).let { x -> ToolResult(x.getString("i"), x.getString("n"), x.getString("t")) } } })
                }
            }
            val firstUser = out.indexOfFirst { it is AiMsg.User }
            if (firstUser < 0) emptyList() else out.subList(firstUser, out.size)
        } catch (e: Exception) { emptyList() }
    }
}

class AiParam(val name: String, val type: String, val desc: String, val required: Boolean = false, val choices: List<String> = emptyList())

/** One thing Miqrish may do. Tools that change data ([write]) always ask the user first. [rawSchema] replaces the flat parameter list when a tool needs a nested shape. */
class AiTool(val name: String, val desc: String, val params: List<AiParam>, val write: Boolean, private val rawSchema: JSONObject? = null) {
    fun schema(): JSONObject {
        rawSchema?.let { return it }
        val props = JSONObject()
        for (p in params) {
            val o = JSONObject().put("type", p.type).put("description", p.desc)
            if (p.choices.isNotEmpty()) o.put("enum", JSONArray(p.choices))
            props.put(p.name, o)
        }
        val s = JSONObject().put("type", "object").put("properties", props)
        val req = params.filter { it.required }.map { it.name }
        if (req.isNotEmpty()) s.put("required", JSONArray(req))
        return s
    }
}
