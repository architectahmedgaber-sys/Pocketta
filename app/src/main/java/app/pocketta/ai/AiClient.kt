package app.pocketta.ai

import app.pocketta.core.QuickAi
import org.json.JSONArray
import org.json.JSONObject

class AiReply(val text: String, val calls: List<ToolCall>)

/** The answer came from another model than the pinned one. It was thrown away and nothing was done with it. */
class WrongModelException(val got: String?) : Exception("Answer from model '$got' was discarded")

/** Talks to Claude with the user's own key and turns each answer into text plus tool calls. The model is [QuickAi.MODEL] unless the caller passes [QuickAi.SMART_MODEL] for one message; the answer must come from exactly the model asked for. */
object AiClient {
    private const val KEEP_TURNS = 8
    private const val OLD_RESULT_MAX = 300
    private const val MAX_TOKENS = 1200

    /** Sends only the last few turns, and shortens old tool results, so a long chat does not cost more with every message. Starts at a user message so tool calls and their results stay paired. */
    fun trim(history: List<AiMsg>): List<AiMsg> {
        val users = history.indices.filter { history[it] is AiMsg.User }
        if (users.isEmpty()) return history
        val start = if (users.size > KEEP_TURNS) users[users.size - KEEP_TURNS] else 0
        val last = users.last()
        return history.subList(start, history.size).mapIndexed { i, m ->
            if (m is AiMsg.Results && start + i < last)
                AiMsg.Results(m.results.map { r -> if (r.content.length > OLD_RESULT_MAX) r.copy(content = r.content.take(OLD_RESULT_MAX) + "…") else r })
            else m
        }
    }

    /** The request body. Prompt caching marks the instructions + tools and the chat so far, so sending them again costs a tenth. */
    fun requestBody(system: String, history: List<AiMsg>, tools: List<AiTool>, model: String = QuickAi.MODEL): JSONObject {
        val msgs = JSONArray()
        for (m in history) when (m) {
            is AiMsg.User -> if (m.imageB64 == null) msgs.put(JSONObject().put("role", "user").put("content", m.text))
            else msgs.put(JSONObject().put("role", "user").put("content", JSONArray()
                .put(JSONObject().put("type", "image").put("source", JSONObject().put("type", "base64").put("media_type", "image/jpeg").put("data", m.imageB64)))
                .put(JSONObject().put("type", "text").put("text", m.text))))
            is AiMsg.Assistant -> {
                val blocks = JSONArray()
                if (m.text.isNotBlank()) blocks.put(JSONObject().put("type", "text").put("text", m.text))
                for (c in m.calls) blocks.put(JSONObject().put("type", "tool_use").put("id", c.id).put("name", c.name).put("input", c.args))
                if (blocks.length() > 0) msgs.put(JSONObject().put("role", "assistant").put("content", blocks))
            }
            is AiMsg.Results -> {
                val blocks = JSONArray()
                for (r in m.results) blocks.put(JSONObject().put("type", "tool_result").put("tool_use_id", r.callId).put("content", r.content))
                msgs.put(JSONObject().put("role", "user").put("content", blocks))
            }
        }
        if (msgs.length() > 0) {
            val lastMsg = msgs.getJSONObject(msgs.length() - 1)
            val c = lastMsg.get("content")
            val blocks = if (c is JSONArray) c else JSONArray().put(JSONObject().put("type", "text").put("text", c.toString()))
            blocks.getJSONObject(blocks.length() - 1).put("cache_control", JSONObject().put("type", "ephemeral"))
            lastMsg.put("content", blocks)
        }
        val sys = JSONArray().put(JSONObject().put("type", "text").put("text", system).put("cache_control", JSONObject().put("type", "ephemeral")))
        val body = JSONObject().put("model", model).put("max_tokens", MAX_TOKENS).put("system", sys).put("messages", msgs)
        val defs = JSONArray()
        for (t in tools) defs.put(JSONObject().put("name", t.name).put("description", t.desc).put("input_schema", t.schema()))
        if (defs.length() > 0) body.put("tools", defs)
        return body
    }

    /**
     * One request. [onUsage] gets the tokens of every answer that has a usage block, even a discarded one (it was billed).
     * Throws [QuickAiHttpError] on an HTTP error and [WrongModelException] when the answer came from another model.
     */
    suspend fun chat(key: String, system: String, fullHistory: List<AiMsg>, tools: List<AiTool>, model: String = QuickAi.MODEL, onUsage: (QuickAi.Usage, Boolean) -> Unit): AiReply {
        require(model in QuickAi.ALLOWED_MODELS)
        val raw = QuickAiTransport(key).send(requestBody(system, trim(fullHistory), tools, model).toString())
        val res = JSONObject(raw)
        val usage = QuickAi.usageOf(raw)
        val got = res.optString("model").ifEmpty { null }
        if (got != model) {
            usage?.let { onUsage(it, false) }
            throw WrongModelException(got)
        }
        usage?.let { onUsage(it, true) }
        val content = res.optJSONArray("content") ?: JSONArray()
        val text = StringBuilder()
        val calls = ArrayList<ToolCall>()
        for (i in 0 until content.length()) {
            val b = content.getJSONObject(i)
            when (b.optString("type")) {
                "text" -> text.append(b.optString("text"))
                "tool_use" -> calls += ToolCall(b.optString("id"), b.optString("name"), b.optJSONObject("input") ?: JSONObject())
            }
        }
        return AiReply(text.toString().trim(), calls)
    }
}
