import { useState, useEffect, useRef } from 'react'

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000'

function App() {
  const [sessionId, setSessionId] = useState(null)
  const [documentId, setDocumentId] = useState(null)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const messagesEndRef = useRef(null)

  // Do not pre-generate session ID
  // It will be created by backend after document upload

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Upload document
  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    if (!file) return

    setIsUploading(true)
    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await fetch(`${API_BASE}/api/upload/document`, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (data.success) {
        setDocumentId(data.documentId)
        setUploadedFiles(prev => [...prev, {
          id: data.documentId,
          name: file.name,
          type: file.type,
          size: file.size,
          uploadedAt: new Date().toLocaleString()
        }])

        // Create chat session for this document - sessionId will be set in createChatSession
        await createChatSession(data.documentId)
      } else {
        alert('Upload failed: ' + data.message)
      }
    } catch (error) {
      console.error('Upload error:', error)
      alert('Upload failed')
    } finally {
      setIsUploading(false)
    }
  }

  // Create chat session
  const createChatSession = async (docId) => {
    try {
      const response = await fetch(`${API_BASE}/api/chat/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: docId,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setSessionId(data.sessionId)
        console.log('Chat session created:', data.sessionId)
      } else {
        console.error('Failed to create session:', data.message)
      }
    } catch (error) {
      console.error('Session creation error:', error)
    }
  }

  // Ask question
  const handleAskQuestion = async () => {
    if (!question.trim() || !sessionId) {
      alert('Please upload a document and wait for session creation before asking questions.')
      return
    }

    setIsLoading(true)
    const userQuestion = question.trim()
    setQuestion('')

    // Add user message to UI
    setMessages(prev => [...prev, {
      role: 'user',
      message: userQuestion,
      timestamp: new Date()
    }])

    try {
      const response = await fetch(`${API_BASE}/api/chat/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          question: userQuestion,
        }),
      })

      const data = await response.json()

      if (data.success) {
        // Add assistant response to UI
        setMessages(prev => [...prev, {
          role: 'assistant',
          message: data.answer,
          chunks: data.chunks,
          timestamp: new Date()
        }])
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          message: 'Sorry, I encountered an error processing your question.',
          timestamp: new Date()
        }])
      }
    } catch (error) {
      console.error('Question error:', error)
      setMessages(prev => [...prev, {
        role: 'assistant',
        message: 'Sorry, I encountered an error processing your question.',
        timestamp: new Date()
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleAskQuestion()
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-center mb-8 text-blue-600">
          DocMind AI - RAG Chat System
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Document Upload Section */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Document Upload</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select PDF or CSV file
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.csv"
                    onChange={handleFileUpload}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    disabled={isUploading}
                  />
                </div>

                {isUploading && (
                  <div className="flex items-center space-x-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    <span className="text-sm text-gray-600">Uploading...</span>
                  </div>
                )}
              </div>

              {/* Uploaded Files List */}
              {uploadedFiles.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-3">Uploaded Documents</h3>
                  <div className="space-y-2">
                    {uploadedFiles.map((file) => (
                      <div key={file.id} className="bg-gray-50 rounded p-3">
                        <div className="font-medium text-sm">{file.name}</div>
                        <div className="text-xs text-gray-500">
                          {file.type} • {(file.size / 1024).toFixed(1)} KB • {file.uploadedAt}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Chat Interface */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Chat with Your Document</h2>

              {!documentId ? (
                <div className="text-center py-12 text-gray-500">
                  <p>Please upload a document first to start chatting.</p>
                </div>
              ) : (
                <>
                  {/* Messages */}
                  <div className="h-96 overflow-y-auto border rounded-lg p-4 mb-4 bg-gray-50">
                    {messages.length === 0 ? (
                      <div className="text-center text-gray-500 py-8">
                        <p>Ask a question about your uploaded document!</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {messages.map((msg, index) => (
                          <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                              msg.role === 'user'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white border border-gray-200 text-gray-800'
                            }`}>
                              <div className="text-sm">{msg.message}</div>
                              {msg.chunks && msg.chunks.length > 0 && (
                                <div className="mt-2 text-xs opacity-75">
                                  <div className="font-medium mb-1">Retrieved chunks:</div>
                                  {msg.chunks.slice(0, 2).map((chunk, i) => (
                                    <div key={i} className="truncate">
                                      "{(chunk.content || chunk.chunk_text || '').substring(0, 100)}..."
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                        {isLoading && (
                          <div className="flex justify-start">
                            <div className="bg-white border border-gray-200 rounded-lg px-4 py-2">
                              <div className="flex items-center space-x-2">
                                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-gray-400"></div>
                                <span className="text-sm text-gray-600">Thinking...</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Question Input */}
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Ask a question about your document..."
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      disabled={isLoading}
                    />
                    <button
                      onClick={handleAskQuestion}
                      disabled={isLoading || !question.trim()}
                      className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {isLoading ? 'Sending...' : 'Ask'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
