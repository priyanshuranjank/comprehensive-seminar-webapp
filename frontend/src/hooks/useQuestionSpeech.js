import { useEffect, useCallback } from 'react'

function applyPreferredVoice(utterance, lang) {
  const voices = window.speechSynthesis.getVoices()
  if (!voices?.length) return
  const exact = voices.find((v) => v.lang === lang)
  if (exact) {
    utterance.voice = exact
    return
  }
  const langMain = lang.split('-')[0]
  const match = voices.find((v) => v.lang?.startsWith(langMain))
  if (match) utterance.voice = match
}

/**
 * Speaks interview questions aloud using the Web Speech API (speechSynthesis).
 * Cancels any in-progress speech when the question text changes or the hook is disabled.
 */
export function useQuestionSpeech({
  text,
  enabled = true,
  lang = 'en-IN',
  rate = 0.95,
}) {
  const supportsSpeech =
    typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined'

  const speak = useCallback(
    (utteranceText) => {
      if (!supportsSpeech || !utteranceText?.trim()) return

      const trimmed = utteranceText.trim()
      window.speechSynthesis.cancel()

      const utterance = new SpeechSynthesisUtterance(trimmed)
      utterance.lang = lang
      utterance.rate = rate
      applyPreferredVoice(utterance, lang)

      window.speechSynthesis.speak(utterance)
    },
    [supportsSpeech, lang, rate]
  )

  const cancelSpeech = useCallback(() => {
    if (supportsSpeech) {
      window.speechSynthesis.cancel()
    }
  }, [supportsSpeech])

  useEffect(() => {
    if (!supportsSpeech) return undefined

    const loadVoices = () => {
      window.speechSynthesis.getVoices()
    }
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
    }
  }, [supportsSpeech])

  useEffect(() => {
    if (!enabled || !supportsSpeech || !text?.trim()) {
      return undefined
    }

    const id = window.setTimeout(() => {
      speak(text)
    }, 0)

    return () => {
      window.clearTimeout(id)
      cancelSpeech()
    }
  }, [text, enabled, supportsSpeech, speak, cancelSpeech])

  const replay = useCallback(() => {
    speak(text || '')
  }, [text, speak])

  return {
    supportsSpeech,
    cancelSpeech,
    replay,
  }
}
