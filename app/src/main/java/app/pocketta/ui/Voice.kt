package app.pocketta.ui

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import app.pocketta.i18n.Tr

/**
 * Voice entry for the add sheet. The words are only put into the one-line field; the person still taps Save.
 * It uses on-device speech recognition (Android 13+ with a speech pack installed): no audio is stored or sent.
 * If the phone cannot do that, [onMessage] says so, unless the user allowed Google's online service ([allowOnline], off by default).
 * Returns a function that starts listening.
 */
@Composable
fun rememberVoiceInput(lang: String, onText: (String) -> Unit, onMessage: (String) -> Unit, allowOnline: Boolean = false): () -> Unit {
    val context = LocalContext.current
    val holder = remember { arrayOfNulls<SpeechRecognizer>(1) }
    DisposableEffect(Unit) { onDispose { holder[0]?.destroy(); holder[0] = null } }

    /** [retry]: one more try is allowed when nothing was heard. [tag]: language tag, "ar-EG" first and plain "ar" if the phone does not have that one. */
    fun listen(c: Context, retry: Boolean = true, tag: String = if (lang == Tr.AR) "ar-EG" else "en-US") {
        // Google's online service when it is allowed (the default for Miqrish) and available; otherwise the phone's own recognition.
        val online = allowOnline && SpeechRecognizer.isRecognitionAvailable(c)
        val onDevice = !online && Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c)
        if (!onDevice && !online) {
            onMessage("Voice entry needs speech recognition that works on the phone itself, and this phone does not have it. Nothing was recorded or sent. Type instead.")
            return
        }
        holder[0]?.destroy()
        val r = if (onDevice && Build.VERSION.SDK_INT >= 33) SpeechRecognizer.createOnDeviceSpeechRecognizer(c) else SpeechRecognizer.createSpeechRecognizer(c)
        holder[0] = r
        var heard = ""
        fun finish() { r.destroy(); if (holder[0] === r) holder[0] = null }
        fun again(newRetry: Boolean, newTag: String) {
            finish()
            Handler(Looper.getMainLooper()).post { listen(c, newRetry, newTag) }
        }
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) { onMessage("Listening...") }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            /** What you are saying shows up while you speak, so you can see that it hears you. */
            override fun onPartialResults(partialResults: Bundle?) {
                val t = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                if (t.isNotBlank()) { heard = t; onMessage("… $t") }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
            override fun onError(error: Int) {
                // It stopped early but already caught words: use them.
                if (heard.isNotBlank() && (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)) {
                    onMessage(""); onText(heard); finish(); return
                }
                when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> {
                        if (retry) { again(false, tag); return }
                        onMessage("Did not hear anything. Tap the microphone and try again.")
                    }
                    12, 13 -> {
                        // The exact language is missing: try general Arabic once before giving up.
                        if (tag != "ar" && lang == Tr.AR) { again(retry, "ar"); return }
                        onMessage("This language is not installed for offline speech on this phone. Type instead.")
                    }
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> onMessage("The microphone is blocked. Allow it for Pocketta in the phone settings.")
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> onMessage("Voice needs the internet right now. Check the connection and try again.")
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> onMessage("The phone's speech service is busy. Try again in a moment.")
                    SpeechRecognizer.ERROR_AUDIO -> onMessage("Microphone problem. Close other apps that use it and try again.")
                    else -> onMessage("Voice entry did not work. Type instead.")
                }
                finish()
            }
            override fun onResults(results: Bundle?) {
                val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty().ifBlank { heard }
                if (text.isBlank()) {
                    if (retry) { again(false, tag); return }
                    onMessage("Did not hear anything. Tap the microphone and try again.")
                } else { onMessage(""); onText(text) }
                finish()
            }
        })
        r.startListening(
            Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                // Wait for a real pause before closing, so it does not give up while you are still thinking.
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1800L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 3000L)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, onDevice)
        )
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) listen(context) else onMessage("Allow the microphone to use voice entry, or type instead.")
    }
    return {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) listen(context)
        else permission.launch(Manifest.permission.RECORD_AUDIO)
    }
}
