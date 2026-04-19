import React, { useState, useRef, useEffect, useCallback } from 'react'
import DashboardLayout from '../../components/Layouts/DashboardLayout'
import axiosInstance from '../../utils/axiosInstance'
import { API_PATHS } from '../../utils/apiPaths'
import toast from 'react-hot-toast'
import {
  LuUpload,
  LuMic,
  LuMicOff,
  LuCircleCheck,
  LuClock,
  LuVolume2,
  LuVolumeX,
} from 'react-icons/lu'
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition'
import { Link } from 'react-router-dom'
import { saveMockInterviewAttempt } from '../../services/mockInterviewHistoryService'
import { useQuestionSpeech } from '../../hooks/useQuestionSpeech'

/** Countdown before voice capture can start (thinking time per question). */
const QUESTION_THINKING_SECONDS = 15

const MockInterview = () => {
  const [step, setStep] = useState('upload') // upload, interview, evaluation
  const [resumeFile, setResumeFile] = useState(null)
  const [resumeText, setResumeText] = useState('')
  const [resumeInputMethod, setResumeInputMethod] = useState('paste') // 'paste' or 'upload'
  const [jobRole, setJobRole] = useState('')
  const [experience, setExperience] = useState('')
  const [loading, setLoading] = useState(false)

  // Interview state
  const [currentQuestion, setCurrentQuestion] = useState('')
  const [currentTopic, setCurrentTopic] = useState('')
  const [currentDifficulty, setCurrentDifficulty] = useState('Medium')
  const [conversationHistory, setConversationHistory] = useState([])
  const [questionNumber, setQuestionNumber] = useState(0)
  const [timer, setTimer] = useState(QUESTION_THINKING_SECONDS)
  const [showTimer, setShowTimer] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [manualAnswer, setManualAnswer] = useState('')

  // Evaluation state
  const [evaluation, setEvaluation] = useState(null)
  const [savingToHistory, setSavingToHistory] = useState(false)
  const [savedAttemptId, setSavedAttemptId] = useState(null)
  const [readAloudEnabled, setReadAloudEnabled] = useState(true)
  /** When true, the browser mic is not used for speech-to-text (typing-only answer phase). */
  const [micMuted, setMicMuted] = useState(false)
  /** True after user skips timer / timer ends / starts answering while mic is muted — show Submit without listening. */
  const [readyForAnswer, setReadyForAnswer] = useState(false)

  const timerIntervalRef = useRef(null)
  const micMutedRef = useRef(micMuted)
  const prevMicMutedRef = useRef(micMuted)

  useEffect(() => {
    micMutedRef.current = micMuted
  }, [micMuted])

  const { supportsSpeech: supportsReadAloud, cancelSpeech, replay: replayQuestionSpeech } =
    useQuestionSpeech({
      text: currentQuestion,
      enabled: step === 'interview' && readAloudEnabled,
      lang: 'en-IN',
    })
  const {
    transcript,
    listening,
    resetTranscript,
    browserSupportsSpeechRecognition,
  } = useSpeechRecognition()

  const listeningRef = useRef(listening)
  useEffect(() => {
    listeningRef.current = listening
  }, [listening])

  // Keep manual answer box in sync with live transcript so you see speech in real-time
  useEffect(() => {
    setManualAnswer(transcript)
  }, [transcript])

  // Handle file upload
  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file && file.type === 'application/pdf') {
      setResumeFile(file)
    } else {
      toast.error('Please upload a PDF file')
    }
  }

  // Parse resume or use pasted text
  const handleStartInterview = async () => {
    if (!jobRole.trim()) {
      toast.error('Please enter job role')
      return
    }
    if (!experience.trim()) {
      toast.error('Please enter years of experience')
      return
    }

    let finalResumeText = ''

    if (resumeInputMethod === 'paste') {
      // Use pasted text directly
      if (!resumeText.trim()) {
        toast.error('Please paste your resume text')
        return
      }
      finalResumeText = resumeText.trim()
    } else {
      // Parse PDF file
      if (!resumeFile) {
        toast.error('Please upload a resume PDF')
        return
      }

      setLoading(true)
      const formData = new FormData()
      formData.append('resume', resumeFile)

      try {
        const response = await axiosInstance.post(
          API_PATHS.MOCK_INTERVIEW.PARSE_RESUME,
          formData,
          {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          }
        )

        if (response.data.success) {
          finalResumeText = response.data.resumeText
          setResumeText(finalResumeText)
          toast.success('Resume parsed successfully!')
        } else {
          toast.error('Failed to parse resume')
          setLoading(false)
          return
        }
      } catch (error) {
        console.error('Error parsing resume:', error)
        toast.error(error.response?.data?.message || 'Failed to parse resume. Try pasting text instead.')
        setLoading(false)
        return
      }
    }

    // Start interview with resume text
    await startInterview(finalResumeText)
  }

  // Start interview
  const startInterview = async (parsedResumeText) => {
    setLoading(true)
    try {
      const response = await axiosInstance.post(API_PATHS.MOCK_INTERVIEW.START, {
        jobRole,
        experience,
        resumeText: parsedResumeText || resumeText,
      })

      if (response.data.success) {
        setCurrentQuestion(response.data.question)
        setCurrentTopic(response.data.topic)
        setCurrentDifficulty(response.data.difficulty)
        setQuestionNumber(1)
        setStep('interview')
        setReadyForAnswer(false)
        setShowTimer(true)
        setTimer(QUESTION_THINKING_SECONDS)
        toast.success('Interview started!')
      }
    } catch (error) {
      console.error('Error starting interview:', error)
      toast.error(error.response?.data?.message || 'Failed to start interview')
    } finally {
      setLoading(false)
    }
  }

  // Start recording (or typing-only phase if microphone is muted)
  const startRecording = useCallback(() => {
    if (showTimer) {
      setShowTimer(false)
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }

    if (micMuted) {
      setReadyForAnswer(true)
      return
    }

    if (listening) return

    setReadyForAnswer(false)
    SpeechRecognition.startListening({
      continuous: true,
      language: 'en-IN',
    }).catch((error) => {
      console.error('Error starting recording:', error)
      toast.error('Failed to start recording. Please try again.')
    })
  }, [listening, showTimer, micMuted])

  const startRecordingRef = useRef(startRecording)
  useEffect(() => {
    startRecordingRef.current = startRecording
  }, [startRecording])

  useEffect(() => {
    if (micMuted && listening) {
      SpeechRecognition.stopListening()
      setReadyForAnswer(true)
    }
  }, [micMuted, listening])

  /** When user turns mic back on after a muted answer phase, start listening immediately (no extra button). */
  useEffect(() => {
    const wasMuted = prevMicMutedRef.current
    prevMicMutedRef.current = micMuted

    if (step !== 'interview') return
    if (!wasMuted || micMuted) return
    if (!readyForAnswer || listening || showTimer) return
    if (listeningRef.current) return

    setReadyForAnswer(false)
    SpeechRecognition.startListening({
      continuous: true,
      language: 'en-IN',
    }).catch((error) => {
      console.error('Error starting recording:', error)
      toast.error('Failed to start recording. Please try again.')
      setReadyForAnswer(true)
    })
  }, [step, micMuted, readyForAnswer, listening, showTimer])

  // Countdown runs only while showTimer is true; do not depend on `timer` or `listening` (avoids reset bugs / early STT).
  useEffect(() => {
    if (!showTimer) {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
      return undefined
    }

    timerIntervalRef.current = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current)
            timerIntervalRef.current = null
          }
          setShowTimer(false)
          window.setTimeout(() => {
            if (listeningRef.current) return
            if (micMutedRef.current) {
              setReadyForAnswer(true)
            } else {
              startRecordingRef.current()
            }
          }, 100)
          return QUESTION_THINKING_SECONDS
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }
  }, [showTimer])

  // Stop recording and submit answer
  const stopRecordingAndSubmit = async () => {
    SpeechRecognition.stopListening()

    const answerText = (manualAnswer || transcript).trim()
    if (!answerText) {
      toast.error('Please provide an answer')
      return
    }

    setIsProcessing(true)

    // Add to conversation history
    const newHistory = [
      ...conversationHistory,
      {
        question: currentQuestion,
        answer: answerText,
        topic: currentTopic,
        difficulty: currentDifficulty,
      },
    ]
    setConversationHistory(newHistory)

    try {
      const response = await axiosInstance.post(API_PATHS.MOCK_INTERVIEW.FOLLOW_UP, {
        previousQuestion: currentQuestion,
        candidateAnswer: answerText,
        conversationHistory: newHistory,
        topic: currentTopic,
        difficulty: currentDifficulty,
        jobRole,
        experience,
      })

      if (response.data.success) {
        setCurrentQuestion(response.data.question)
        setCurrentTopic(response.data.topic)
        setCurrentDifficulty(response.data.difficulty)
        setQuestionNumber((prev) => prev + 1)
        setReadyForAnswer(false)
        setShowTimer(true)
        setTimer(QUESTION_THINKING_SECONDS)

        // Check if interview should end (after 10 questions)
        if (questionNumber + 1 >= 10) {
          // Wait a moment then end interview
          setTimeout(() => {
            endInterview(newHistory)
          }, 500)
        }
      }
    } catch (error) {
      console.error('Error getting follow-up:', error)
      toast.error(error.response?.data?.message || 'Failed to get follow-up question')
    } finally {
      setIsProcessing(false)
      setReadyForAnswer(false)
      setManualAnswer('')
      resetTranscript()
    }
  }

  // End interview and get evaluation
  const endInterview = async (finalHistory) => {
    cancelSpeech()
    setLoading(true)
    try {
      const response = await axiosInstance.post(API_PATHS.MOCK_INTERVIEW.EVALUATE, {
        conversationHistory: finalHistory || conversationHistory,
        jobRole,
        experience,
      })

      if (response.data.success) {
        const evaluationData = response.data.evaluation
        setEvaluation(evaluationData)
        setStep('evaluation')
        toast.success('Interview completed!')

        // Save the attempt to history (non-blocking UX, but awaited for reliability)
        if (!savedAttemptId) {
          setSavingToHistory(true)
          try {
            const saveRes = await saveMockInterviewAttempt({
              jobRole,
              experience,
              evaluation: evaluationData,
              conversationHistory: finalHistory || conversationHistory,
              meta: {
                questionCount: Array.isArray(finalHistory || conversationHistory)
                  ? (finalHistory || conversationHistory).length
                  : null,
              },
            })
            if (saveRes?.success && saveRes?.attempt?._id) {
              setSavedAttemptId(saveRes.attempt._id)
            }
          } catch (e) {
            // Saving history should never block evaluation view.
            console.error('Error saving mock interview history:', e)
          } finally {
            setSavingToHistory(false)
          }
        }
      }
    } catch (error) {
      console.error('Error evaluating interview:', error)
      toast.error(error.response?.data?.message || 'Failed to evaluate interview')
    } finally {
      setLoading(false)
    }
  }

  // Manual end interview
  const handleEndInterview = () => {
    if (window.confirm('Are you sure you want to end the interview?')) {
      cancelSpeech()
      endInterview()
    }
  }

  if (!browserSupportsSpeechRecognition) {
    return (
      <DashboardLayout>
        <div className="container mx-auto pt-8 pb-8 px-4 md:px-0">
          <p className="text-red-600">
            Your browser does not support speech recognition. Please use a supported browser like Chrome or Edge.
          </p>
        </div>
      </DashboardLayout>
    )
  }

  // Render upload form
  if (step === 'upload') {
    return (
      <DashboardLayout>
        <div className="container mx-auto pt-8 pb-8 px-4 md:px-0">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-3xl md:text-4xl font-bold text-black mb-2">
              Mock Interview
            </h1>
            <p className="text-gray-600 mb-8">
              Upload your resume and get ready for an AI-powered mock interview
            </p>

            <div className="bg-[#FFFEF8] p-8 rounded-xl shadow-sm border border-amber-100">
              <div className="space-y-6">
                {/* Input Method Selection */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Resume Input Method
                  </label>
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setResumeInputMethod('paste')}
                      className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
                        resumeInputMethod === 'paste'
                          ? 'border-amber-400 bg-amber-50 text-amber-700 font-semibold'
                          : 'border-gray-300 bg-white text-gray-700 hover:border-amber-300'
                      }`}
                    >
                      Paste Text
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeInputMethod('upload')}
                      className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
                        resumeInputMethod === 'upload'
                          ? 'border-amber-400 bg-amber-50 text-amber-700 font-semibold'
                          : 'border-gray-300 bg-white text-gray-700 hover:border-amber-300'
                      }`}
                    >
                      Upload PDF
                    </button>
                  </div>
                </div>

                {/* Resume Input - Paste Text */}
                {resumeInputMethod === 'paste' && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Paste Your Resume Text
                    </label>
                    <textarea
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Copy and paste your resume content here... Include your skills, experience, projects, education, etc."
                      rows={10}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-amber-400 focus:outline-none resize-none"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Tip: Copy all text from your resume document and paste it here
                    </p>
                  </div>
                )}

                {/* Resume Input - Upload PDF */}
                {resumeInputMethod === 'upload' && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Upload Resume (PDF)
                    </label>
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-amber-400 transition-colors">
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={handleFileChange}
                        className="hidden"
                        id="resume-upload"
                      />
                      <label
                        htmlFor="resume-upload"
                        className="cursor-pointer flex flex-col items-center"
                      >
                        <LuUpload className="text-4xl text-amber-600 mb-2" />
                        <span className="text-sm text-gray-600">
                          {resumeFile ? resumeFile.name : 'Click to upload PDF resume'}
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Job Role */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Job Role Applied For
                  </label>
                  <input
                    type="text"
                    value={jobRole}
                    onChange={(e) => setJobRole(e.target.value)}
                    placeholder="e.g., Software Engineer, Frontend Developer"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Experience */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="e.g., 2"
                    min="0"
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  onClick={handleStartInterview}
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-[#FF9324] to-[#e99a4b] text-white font-semibold py-3 rounded-full hover:bg-black hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Processing...' : 'Start Mock Interview'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Render interview interface
  if (step === 'interview') {
    return (
      <DashboardLayout>
        <div className="container mx-auto pt-8 pb-8 px-4 md:px-0">
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <h1 className="text-2xl font-bold text-black">Mock Interview</h1>
                <p className="text-sm text-gray-600">
                  Question {questionNumber} • {currentTopic} • {currentDifficulty}
                </p>
              </div>
              <button
                onClick={handleEndInterview}
                className="px-4 py-2 text-sm font-semibold text-red-600 hover:text-red-700 border border-red-300 rounded-full hover:bg-red-50 transition-colors"
              >
                End Interview
              </button>
            </div>

            {/* Question Card */}
            <div className="bg-[#FFFEF8] p-8 rounded-xl shadow-sm border border-amber-100 mb-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-amber-600 font-bold">{questionNumber}</span>
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => setReadAloudEnabled((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        readAloudEnabled
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-gray-300 bg-white text-gray-600'
                      }`}
                      title={readAloudEnabled ? 'Turn off read aloud' : 'Turn on read aloud'}
                    >
                      {readAloudEnabled ? (
                        <LuVolume2 className="text-base" aria-hidden />
                      ) : (
                        <LuVolumeX className="text-base" aria-hidden />
                      )}
                      {readAloudEnabled ? 'Read aloud on' : 'Read aloud off'}
                    </button>
                    {supportsReadAloud && (
                      <button
                        type="button"
                        onClick={replayQuestionSpeech}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:border-amber-300 transition-colors"
                      >
                        Replay question
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMicMuted((m) => !m)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        micMuted
                          ? 'border-red-300 bg-red-50 text-red-800'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      }`}
                      title={micMuted ? 'Unmute microphone for voice answers' : 'Mute microphone (type answers only)'}
                    >
                      {micMuted ? (
                        <LuMicOff className="text-base" aria-hidden />
                      ) : (
                        <LuMic className="text-base" aria-hidden />
                      )}
                      {micMuted ? 'Mic muted' : 'Mic on'}
                    </button>
                  </div>
                  {!supportsReadAloud && (
                    <p className="text-xs text-gray-500 mb-2">
                      This browser does not support read aloud for questions.
                    </p>
                  )}
                  <p className="text-lg text-gray-800 leading-relaxed">{currentQuestion}</p>
                </div>
              </div>

              {/* Timer */}
              {showTimer && (
                <div className="flex items-center gap-2 text-amber-600 mb-4">
                  <LuClock className="text-xl" />
                  <span className="font-semibold">Thinking time: {timer}s</span>
                </div>
              )}

              {micMuted && (
                <div className="flex items-center gap-2 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4 text-sm">
                  <LuMicOff className="text-lg flex-shrink-0" aria-hidden />
                  <span>
                    Microphone is muted — your voice won&apos;t be captured. Type your answer below, or unmute to use
                    voice.
                  </span>
                </div>
              )}

              {/* Recording Status */}
              {listening && !micMuted && (
                <div className="flex items-center gap-2 text-red-600 mb-4 animate-pulse">
                  <LuMic className="text-xl" />
                  <span className="font-semibold">Recording... Speak your answer</span>
                </div>
              )}

              {/* Transcribed Text */}
              {transcript && (
                <div className="bg-white p-4 rounded-lg border border-gray-200 mb-4">
                  <p className="text-gray-700 whitespace-pre-wrap">{transcript}</p>
                  {((transcript.toLowerCase().match(/\b(um|uh|like|actually|basically|you know|well|so|kind of|sort of)\b/gi) || []).length) > 0 && (
                    <p className="text-xs text-amber-600 mt-2">
                      Filler words detected: {
                        (transcript.toLowerCase().match(/\b(um|uh|like|actually|basically|you know|well|so|kind of|sort of)\b/gi) || []).length
                      }
                    </p>
                  )}
                </div>
              )}

              {/* Manual Answer Fallback */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  If voice input doesn&apos;t capture properly, you can type or edit your answer here before submitting
                </label>
                <textarea
                  value={manualAnswer}
                  onChange={(e) => setManualAnswer(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:border-amber-400 focus:outline-none text-sm"
                  placeholder="You can correct the transcribed answer here or type your answer manually..."
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-4">
                {!listening && !readyForAnswer && (
                  <button
                    onClick={startRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#FF9324] to-[#e99a4b] text-white font-semibold rounded-full hover:bg-black hover:text-white transition-colors"
                  >
                    <LuMic className="text-xl" />
                    {showTimer ? 'Start Answering (Skip Timer)' : 'Start Answering'}
                  </button>
                )}

                {(listening || readyForAnswer) && (
                  <button
                    onClick={stopRecordingAndSubmit}
                    disabled={isProcessing}
                    className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white font-semibold rounded-full hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    <LuCircleCheck className="text-xl" />
                    {isProcessing ? 'Processing...' : 'Submit Answer'}
                  </button>
                )}
              </div>
            </div>

            {/* Conversation History */}
            {conversationHistory.length > 0 && (
              <div className="bg-gray-50 p-6 rounded-xl">
                <h3 className="font-semibold text-gray-700 mb-4">Conversation History</h3>
                <div className="space-y-4">
                  {conversationHistory.map((item, idx) => (
                    <div key={idx} className="bg-white p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-amber-600">
                          Q{idx + 1} • {item.topic}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mb-2 font-medium">{item.question}</p>
                      <p className="text-sm text-gray-600">{item.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Render evaluation
  if (step === 'evaluation' && evaluation) {
    return (
      <DashboardLayout>
        <div className="container mx-auto pt-8 pb-8 px-4 md:px-0">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-3xl font-bold text-black mb-8">Interview Evaluation</h1>

            {/* Scores */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-[#FFFEF8] p-6 rounded-xl border border-amber-100">
                <p className="text-sm text-gray-600 mb-2">Technical</p>
                <p className="text-3xl font-bold text-amber-600">{evaluation.technical_score}/10</p>
              </div>
              <div className="bg-[#FFFEF8] p-6 rounded-xl border border-amber-100">
                <p className="text-sm text-gray-600 mb-2">Communication</p>
                <p className="text-3xl font-bold text-amber-600">{evaluation.communication_score}/10</p>
              </div>
              <div className="bg-[#FFFEF8] p-6 rounded-xl border border-amber-100">
                <p className="text-sm text-gray-600 mb-2">Problem Solving</p>
                <p className="text-3xl font-bold text-amber-600">{evaluation.problem_solving_score}/10</p>
              </div>
              <div className="bg-[#FFFEF8] p-6 rounded-xl border border-amber-100">
                <p className="text-sm text-gray-600 mb-2">Confidence</p>
                <p className="text-3xl font-bold text-amber-600">{evaluation.confidence_score}/10</p>
              </div>
            </div>

            {/* Hire Recommendation */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-6 rounded-xl border border-amber-200 mb-8">
              <h2 className="text-xl font-bold text-gray-800 mb-2">Recommendation</h2>
              <p className="text-2xl font-semibold text-amber-600">{evaluation.hire_recommendation}</p>
            </div>

            {/* Strengths */}
            <div className="bg-green-50 p-6 rounded-xl border border-green-200 mb-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Strengths</h2>
              <ul className="space-y-2">
                {evaluation.strengths?.map((strength, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <LuCircleCheck className="text-green-600 mt-1 flex-shrink-0" />
                    <span className="text-gray-700">{strength}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div className="bg-red-50 p-6 rounded-xl border border-red-200 mb-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Areas for Improvement</h2>
              <ul className="space-y-2">
                {evaluation.weaknesses?.map((weakness, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-red-600 mt-1">•</span>
                    <span className="text-gray-700">{weakness}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Suggestions */}
            <div className="bg-blue-50 p-6 rounded-xl border border-blue-200 mb-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Improvement Suggestions</h2>
              <ul className="space-y-2">
                {evaluation.improvement_suggestions?.map((suggestion, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-blue-600 mt-1">→</span>
                    <span className="text-gray-700">{suggestion}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Overall Feedback */}
            {evaluation.overall_feedback && (
              <div className="bg-[#FFFEF8] p-6 rounded-xl border border-amber-100">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Overall Feedback</h2>
                <p className="text-gray-700 leading-relaxed">{evaluation.overall_feedback}</p>
              </div>
            )}

            {/* History Save / Link */}
            <div className="mt-6 text-center">
              {savingToHistory ? (
                <p className="text-sm text-gray-600">Saving this attempt to history…</p>
              ) : (
                <p className="text-sm text-gray-600">
                  {savedAttemptId ? (
                    <>
                      Saved to history.{" "}
                      <Link to="/mock-interview/history" className="font-semibold text-amber-700 hover:underline">
                        View history
                      </Link>
                    </>
                  ) : (
                    <>
                      Tip: You can view your saved attempts in{" "}
                      <Link to="/mock-interview/history" className="font-semibold text-amber-700 hover:underline">
                        History
                      </Link>
                      .
                    </>
                  )}
                </p>
              )}
            </div>

            {/* Restart Button */}
            <div className="mt-8 text-center">
              <button
                onClick={() => {
                  cancelSpeech()
                  setStep('upload')
                  setResumeFile(null)
                  setResumeText('')
                  setJobRole('')
                  setExperience('')
                  setCurrentQuestion('')
                  setConversationHistory([])
                  setQuestionNumber(0)
                  setEvaluation(null)
                  setSavingToHistory(false)
                  setSavedAttemptId(null)
                  setMicMuted(false)
                  setReadyForAnswer(false)
                  setTimer(QUESTION_THINKING_SECONDS)
                }}
                className="px-8 py-3 bg-gradient-to-r from-[#FF9324] to-[#e99a4b] text-white font-semibold rounded-full hover:bg-black hover:text-white transition-colors"
              >
                Take Another Interview
              </button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return null
}

export default MockInterview

