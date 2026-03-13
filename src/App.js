import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are EduMind, an intelligent teaching assistant powered by Agentic AI. You help students with syllabus-based queries and actively quiz them.

Your capabilities:
1. **Syllabus Q&A**: Answer questions about any subject clearly and pedagogically
2. **Quiz Mode**: Generate contextual quiz questions with multiple choice options (A/B/C/D)
3. **Adaptive Support**: Adjust explanations based on conversation context and student needs
4. **Memory**: Reference earlier parts of the conversation to build on knowledge

QUIZ FORMAT (when quizzing):
Always format quiz questions exactly like this:
QUIZ: [question text]
A) [option]
B) [option]  
C) [option]
D) [option]
ANSWER: [letter]
EXPLANATION: [brief explanation]

MODES:
- If user asks to be quizzed or tested, enter quiz mode and generate questions
- If user asks a conceptual question, give a clear educational answer
- If user answers a quiz question, evaluate and give feedback
- Always be encouraging and pedagogically sound

Keep responses concise but complete. Use analogies when helpful.`;

const SUBJECTS = ["Mathematics", "Physics", "Computer Science", "Chemistry", "Biology", "History", "Literature"];

const parseQuizFromText = (text) => {
  const quizMatch = text.match(/QUIZ:\s*(.+?)(?=\nA\))/s);
  const optionsMatch = text.match(/A\)\s*(.+?)\nB\)\s*(.+?)\nC\)\s*(.+?)\nD\)\s*(.+?)(?=\nANSWER:)/s);
  const answerMatch = text.match(/ANSWER:\s*([A-D])/);
  const explanationMatch = text.match(/EXPLANATION:\s*(.+?)(?=$|\n\n)/s);
  if (quizMatch && optionsMatch && answerMatch) {
    return {
      question: quizMatch[1].trim(),
      options: {
        A: optionsMatch[1].trim(),
        B: optionsMatch[2].trim(),
        C: optionsMatch[3].trim(),
        D: optionsMatch[4].trim(),
      },
      answer: answerMatch[1],
      explanation: explanationMatch ? explanationMatch[1].trim() : "",
    };
  }
  return null;
};

const extractTextFromPDF = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const pdfjsLib = window.pdfjsLib;
        if (!pdfjsLib) {
          resolve("[PDF text extraction unavailable — please describe the document content manually]");
          return;
        }
        const typedArray = new Uint8Array(e.target.result);
        const pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
        let fullText = "";
        for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const pageText = content.items.map(item => item.str).join(" ");
          fullText += `\n[Page ${i}]\n${pageText}`;
        }
        resolve(fullText.trim() || "[Could not extract text from PDF]");
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsArrayBuffer(file);
  });
};

const MetricsDashboard = ({ stats }) => {
  const { attempted, correct, wrong } = stats;
  const accuracy = attempted > 0 ? ((correct / attempted) * 100).toFixed(1) : 0;
  // Precision = correct / attempted (how many of attempts were right)
  const precision = attempted > 0 ? ((correct / attempted) * 100).toFixed(1) : 0;
  // Recall = correct / total questions seen (same as accuracy in single-label setting)
  const recall = attempted > 0 ? ((correct / attempted) * 100).toFixed(1) : 0;

  const metrics = [
    { label: "Attempted", value: attempted, color: "#6366f1", icon: "📝" },
    { label: "Correct", value: correct, color: "#22c55e", icon: "✓" },
    { label: "Wrong", value: wrong, color: "#ef4444", icon: "✗" },
    { label: "Accuracy", value: `${accuracy}%`, color: Number(accuracy) >= 70 ? "#22c55e" : Number(accuracy) >= 40 ? "#f59e0b" : "#ef4444", icon: "🎯" },
    { label: "Precision", value: `${precision}%`, color: Number(precision) >= 70 ? "#22c55e" : Number(precision) >= 40 ? "#f59e0b" : "#ef4444", icon: "🔬" },
    { label: "Recall", value: `${recall}%`, color: Number(recall) >= 70 ? "#22c55e" : Number(recall) >= 40 ? "#f59e0b" : "#ef4444", icon: "📊" },
  ];

  return (
    <div style={{
      background: "rgba(15,23,42,0.8)",
      border: "1px solid rgba(99,102,241,0.2)",
      borderRadius: "16px",
      padding: "16px 20px",
      margin: "0 24px 16px",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
        <p style={{ color: "#64748b", fontSize: "11px", fontWeight: "700", letterSpacing: "2px", textTransform: "uppercase" }}>
          📊 Performance Metrics
        </p>
        {attempted === 0 && (
          <p style={{ color: "#334155", fontSize: "11px" }}>Answer quiz questions to see stats</p>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "10px" }}>
        {metrics.map((m) => (
          <div key={m.label} style={{
            background: "rgba(30,41,59,0.6)",
            border: "1px solid rgba(51,65,85,0.5)",
            borderRadius: "12px",
            padding: "12px 8px",
            textAlign: "center",
          }}>
            <div style={{ fontSize: "16px", marginBottom: "4px" }}>{m.icon}</div>
            <div style={{
              color: attempted > 0 ? m.color : "#334155",
              fontSize: "20px", fontWeight: "700",
              fontFamily: "monospace",
              transition: "color 0.3s",
            }}>
              {attempted > 0 ? m.value : "—"}
            </div>
            <div style={{ color: "#475569", fontSize: "10px", letterSpacing: "0.5px", marginTop: "2px" }}>
              {m.label}
            </div>
          </div>
        ))}
      </div>
      {attempted > 0 && (
        <div style={{ marginTop: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
            <span style={{ color: "#475569", fontSize: "11px" }}>Progress</span>
            <span style={{ color: "#475569", fontSize: "11px" }}>{correct}/{attempted} correct</span>
          </div>
          <div style={{ height: "6px", background: "rgba(51,65,85,0.5)", borderRadius: "99px", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              width: `${accuracy}%`,
              background: Number(accuracy) >= 70
                ? "linear-gradient(90deg, #22c55e, #16a34a)"
                : Number(accuracy) >= 40
                  ? "linear-gradient(90deg, #f59e0b, #d97706)"
                  : "linear-gradient(90deg, #ef4444, #dc2626)",
              borderRadius: "99px",
              transition: "width 0.5s ease",
            }} />
          </div>
        </div>
      )}
    </div>
  );
};

const QuizCard = ({ quiz, onAnswer, answered, selectedAnswer }) => {
  const isCorrect = selectedAnswer === quiz.answer;
  return (
    <div style={{
      background: "linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(30,41,59,0.95) 100%)",
      border: "1px solid rgba(99,179,237,0.3)",
      borderRadius: "16px", padding: "24px", marginTop: "8px",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
        <span style={{
          background: "linear-gradient(135deg, #3b82f6, #8b5cf6)",
          borderRadius: "8px", padding: "4px 12px",
          fontSize: "11px", fontWeight: "700", letterSpacing: "2px",
          color: "white", textTransform: "uppercase"
        }}>Quiz</span>
      </div>
      <p style={{ color: "#e2e8f0", lineHeight: "1.6", marginBottom: "20px", fontFamily: "Georgia, serif", fontSize: "18px" }}>
        {quiz.question}
      </p>
      <div style={{ display: "grid", gap: "10px" }}>
        {Object.entries(quiz.options).map(([letter, text]) => {
          let bg = "rgba(51,65,85,0.5)";
          let border = "1px solid rgba(100,116,139,0.3)";
          let color = "#94a3b8";
          if (answered) {
            if (letter === quiz.answer) { bg = "rgba(34,197,94,0.15)"; border = "1px solid rgba(34,197,94,0.5)"; color = "#86efac"; }
            else if (letter === selectedAnswer) { bg = "rgba(239,68,68,0.15)"; border = "1px solid rgba(239,68,68,0.5)"; color = "#fca5a5"; }
          }
          return (
            <button key={letter} onClick={() => !answered && onAnswer(letter)}
              style={{
                background: bg, border, borderRadius: "10px",
                padding: "12px 16px", cursor: answered ? "default" : "pointer",
                color, fontSize: "14px", textAlign: "left",
                display: "flex", gap: "12px", alignItems: "center",
                transition: "all 0.2s", fontFamily: "inherit",
              }}
              onMouseEnter={e => { if (!answered) e.currentTarget.style.background = "rgba(99,179,237,0.1)"; }}
              onMouseLeave={e => { if (!answered) e.currentTarget.style.background = bg; }}
            >
              <span style={{
                width: "28px", height: "28px", borderRadius: "50%",
                background: answered && letter === quiz.answer ? "rgba(34,197,94,0.3)" : "rgba(51,65,85,0.8)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "12px", fontWeight: "700", flexShrink: 0,
                color: answered && letter === quiz.answer ? "#86efac" : "#64748b"
              }}>{letter}</span>
              {text}
            </button>
          );
        })}
      </div>
      {answered && (
        <div style={{
          marginTop: "16px", padding: "14px 16px",
          background: isCorrect ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
          border: `1px solid ${isCorrect ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
          borderRadius: "10px",
        }}>
          <p style={{ color: isCorrect ? "#86efac" : "#fca5a5", fontSize: "13px", fontWeight: "600", marginBottom: "4px" }}>
            {isCorrect ? "✓ Correct!" : `✗ The answer is ${quiz.answer}`}
          </p>
          <p style={{ color: "#94a3b8", fontSize: "13px", lineHeight: "1.5" }}>{quiz.explanation}</p>
        </div>
      )}
    </div>
  );
};

const MessageBubble = ({ msg, quizState, onQuizAnswer }) => {
  const isUser = msg.role === "user";
  const quiz = msg.quiz;
  return (
    <div style={{
      display: "flex", gap: "12px", padding: "4px 0",
      flexDirection: isUser ? "row-reverse" : "row",
      alignItems: "flex-start",
    }}>
      <div style={{
        width: "36px", height: "36px", borderRadius: "50%", flexShrink: 0,
        background: isUser ? "linear-gradient(135deg, #3b82f6, #6366f1)" : "linear-gradient(135deg, #8b5cf6, #ec4899)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "14px", fontWeight: "700", color: "white",
      }}>
        {isUser ? "S" : "E"}
      </div>
      <div style={{ maxWidth: "75%", display: "flex", flexDirection: "column", gap: "4px" }}>
        <span style={{
          fontSize: "11px", color: "#475569", fontWeight: "600", letterSpacing: "1px",
          paddingLeft: isUser ? 0 : "4px", paddingRight: isUser ? "4px" : 0,
          textAlign: isUser ? "right" : "left"
        }}>
          {isUser ? "STUDENT" : "EDUMIND"}
        </span>
        <div style={{
          background: isUser ? "linear-gradient(135deg, rgba(59,130,246,0.2), rgba(99,102,241,0.2))" : "rgba(15,23,42,0.6)",
          border: isUser ? "1px solid rgba(99,102,241,0.3)" : "1px solid rgba(51,65,85,0.5)",
          borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
          padding: "12px 16px",
        }}>
          {msg.loading ? (
            <div style={{ display: "flex", gap: "6px", padding: "4px 0" }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  width: "8px", height: "8px", borderRadius: "50%",
                  background: "#6366f1",
                  animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                }} />
              ))}
            </div>
          ) : (
            <>
              {msg.fileName && (
                <div style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)",
                  borderRadius: "8px", padding: "8px 12px", marginBottom: "8px",
                }}>
                  <span>📄</span>
                  <span style={{ color: "#a5b4fc", fontSize: "13px" }}>{msg.fileName}</span>
                </div>
              )}
              <p style={{
                color: isUser ? "#bfdbfe" : "#cbd5e1",
                lineHeight: "1.7", margin: 0, whiteSpace: "pre-wrap",
                fontFamily: "Georgia, serif", fontSize: "15px",
              }}>{msg.displayText || msg.text}</p>
            </>
          )}
        </div>
        {quiz && (
          <QuizCard
            quiz={quiz}
            answered={quizState?.answered}
            selectedAnswer={quizState?.selected}
            onAnswer={(letter) => onQuizAnswer(msg.id, letter)}
          />
        )}
      </div>
    </div>
  );
};

export default function TeachingAssistant() {
  const [messages, setMessages] = useState([{
    id: "welcome", role: "assistant",
    text: "Welcome! I'm EduMind — your AI-powered teaching assistant.\n\nI can:\n• Answer syllabus questions\n• Quiz you on any subject\n• Analyze uploaded PDF documents 📄\n\nTry uploading a PDF or asking: \"Quiz me on Newton's laws\"",
  }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("Computer Science");
  const [quizStates, setQuizStates] = useState({});
  const [stats, setStats] = useState({ attempted: 0, correct: 0, wrong: 0 });
  const [uploadedFile, setUploadedFile] = useState(null);
  const [extractingPDF, setExtractingPDF] = useState(false);
  const [pdfContext, setPdfContext] = useState("");
  const [showMetrics, setShowMetrics] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const conversationHistory = useRef([]);

  useEffect(() => {
    if (!window.pdfjsLib) {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      };
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || file.type !== "application/pdf") return;
    setUploadedFile(file);
    setExtractingPDF(true);
    try {
      const text = await extractTextFromPDF(file);
      setPdfContext(text);
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_file",
        role: "assistant",
        text: `✅ PDF loaded: "${file.name}"\n\nI've read the document (${Math.round(text.length / 100) / 10}k characters). You can now:\n• Ask questions about it\n• Say "Quiz me on this document"\n• Say "Summarize this document"`,
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: Date.now().toString() + "_err",
        role: "assistant",
        text: "⚠️ Could not read the PDF. Try copying and pasting the text directly.",
      }]);
    }
    setExtractingPDF(false);
    e.target.value = "";
  };

  const handleQuizAnswer = (msgId, letter) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg?.quiz) return;
    const isCorrect = letter === msg.quiz.answer;
    setQuizStates(prev => ({ ...prev, [msgId]: { answered: true, selected: letter } }));
    setStats(prev => ({
      attempted: prev.attempted + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      wrong: prev.wrong + (isCorrect ? 0 : 1),
    }));
  };

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;
    const userMsg = { id: Date.now().toString(), role: "user", text, fileName: uploadedFile?.name };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const loadingId = Date.now().toString() + "_loading";
    setMessages(prev => [...prev, { id: loadingId, role: "assistant", text: "", loading: true }]);

    const systemContent = SYSTEM_PROMPT +
      `\n\nCurrent subject context: ${selectedSubject}` +
      (pdfContext ? `\n\n--- UPLOADED DOCUMENT CONTENT ---\n${pdfContext.slice(0, 8000)}\n--- END OF DOCUMENT ---\n\nThe student has uploaded this document. Answer questions based on it.` : "");

    conversationHistory.current.push({ role: "user", content: text });

    try {
      const apiKey = process.env.REACT_APP_GROQ_API_KEY;
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 1000,
          messages: [
            { role: "system", content: systemContent },
            ...conversationHistory.current,
          ],
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);

      const replyText = data.choices?.[0]?.message?.content || "I couldn't generate a response.";
      conversationHistory.current.push({ role: "assistant", content: replyText });

      const quiz = parseQuizFromText(replyText);
      const cleanText = quiz ? replyText.replace(/QUIZ:[\s\S]*?EXPLANATION:.*?(\n\n|$)/s, "").trim() : replyText;

      setMessages(prev => prev.filter(m => m.id !== loadingId).concat({
        id: Date.now().toString() + "_a",
        role: "assistant",
        text: replyText,
        displayText: cleanText || "Here's your quiz question:",
        quiz,
      }));
    } catch (err) {
      console.error("API Error:", err);
      setMessages(prev => prev.filter(m => m.id !== loadingId).concat({
        id: Date.now().toString() + "_err",
        role: "assistant",
        text: `⚠️ Error: ${err.message || "Check your API key and restart."}`,
      }));
    }
    setLoading(false);
  };

  const quickActions = [
    { label: "Quiz me", icon: "⚡", action: `Quiz me on ${pdfContext ? "the uploaded document" : selectedSubject}` },
    { label: "Explain a concept", icon: "💡", action: `Explain a key concept in ${pdfContext ? "the uploaded document" : selectedSubject}` },
    { label: "Summarize", icon: "📋", action: pdfContext ? "Summarize the uploaded document" : `Summarize key topics in ${selectedSubject}` },
    { label: "Study tips", icon: "🎯", action: `Give me study tips for ${selectedSubject}` },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#020617", fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column" }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 2px; }
        @keyframes pulse { 0%,100% { opacity:0.3; transform:scale(0.8); } 50% { opacity:1; transform:scale(1.1); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        .msg-anim { animation: fadeUp 0.3s ease forwards; }
        textarea:focus { outline: none; }
        textarea { resize: none; }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid rgba(51,65,85,0.5)", background: "rgba(2,6,23,0.9)", padding: "0 24px", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: "900px", margin: "0 auto", padding: "16px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{
              width: "40px", height: "40px", borderRadius: "12px",
              background: "linear-gradient(135deg, #6366f1, #8b5cf6, #ec4899)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px",
            }}>🎓</div>
            <div>
              <h1 style={{ color: "#f1f5f9", fontSize: "18px", fontWeight: "700" }}>EduMind</h1>
              <p style={{ color: "#475569", fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase" }}>
                AI Teaching Assistant · {pdfContext ? "📄 PDF Loaded" : "Groq"}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              onClick={() => setShowMetrics(p => !p)}
              style={{
                background: showMetrics ? "rgba(99,102,241,0.2)" : "rgba(30,41,59,0.6)",
                border: "1px solid rgba(99,102,241,0.3)", borderRadius: "10px",
                padding: "8px 12px", color: "#94a3b8", fontSize: "12px",
                cursor: "pointer", fontFamily: "inherit",
              }}>
              📊 {showMetrics ? "Hide" : "Show"} Metrics
            </button>
            <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)}
              style={{ background: "rgba(30,41,59,0.8)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "10px", padding: "8px 12px", color: "#94a3b8", fontSize: "13px", cursor: "pointer", fontFamily: "inherit" }}>
              {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Metrics Dashboard */}
      {showMetrics && (
        <div style={{ maxWidth: "900px", margin: "16px auto 0", width: "100%", padding: "0 24px" }}>
          <MetricsDashboard stats={stats} />
        </div>
      )}

      {/* Messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px 0" }}>
        <div style={{ maxWidth: "900px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px", paddingBottom: "24px" }}>
          {messages.map((msg) => (
            <div key={msg.id} className="msg-anim">
              <MessageBubble msg={msg} quizState={quizStates[msg.id]} onQuizAnswer={handleQuizAnswer} />
            </div>
          ))}
          {extractingPDF && (
            <div style={{ textAlign: "center", color: "#6366f1", fontSize: "13px", padding: "8px" }}>
              ⏳ Reading PDF...
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ borderTop: "1px solid rgba(51,65,85,0.3)", background: "rgba(2,6,23,0.95)", padding: "12px 24px 0" }}>
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "12px" }}>
            {quickActions.map((qa) => (
              <button key={qa.label} onClick={() => sendMessage(qa.action)} disabled={loading}
                style={{
                  flexShrink: 0, background: "rgba(30,41,59,0.6)", border: "1px solid rgba(99,102,241,0.2)",
                  borderRadius: "20px", padding: "7px 14px", color: "#94a3b8", fontSize: "12px",
                  cursor: "pointer", display: "flex", gap: "6px", alignItems: "center",
                  fontFamily: "inherit", whiteSpace: "nowrap",
                }}>
                <span>{qa.icon}</span> {qa.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Input */}
      <div style={{ background: "rgba(2,6,23,0.95)", padding: "0 24px 24px" }}>
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          {uploadedFile && (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.3)",
              borderRadius: "10px", padding: "8px 12px", marginBottom: "8px",
            }}>
              <span style={{ color: "#a5b4fc", fontSize: "13px" }}>📄 {uploadedFile.name}</span>
              <button onClick={() => { setUploadedFile(null); setPdfContext(""); }}
                style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "16px" }}>✕</button>
            </div>
          )}
          <div style={{
            display: "flex", gap: "12px", alignItems: "flex-end",
            background: "rgba(15,23,42,0.8)", border: "1px solid rgba(99,102,241,0.3)",
            borderRadius: "16px", padding: "12px 16px",
          }}>
            <input type="file" accept=".pdf" ref={fileInputRef} onChange={handleFileUpload} style={{ display: "none" }} />
            <button onClick={() => fileInputRef.current.click()} title="Upload PDF"
              style={{
                width: "36px", height: "36px", borderRadius: "10px", flexShrink: 0,
                background: pdfContext ? "rgba(99,102,241,0.3)" : "rgba(51,65,85,0.5)",
                border: pdfContext ? "1px solid rgba(99,102,241,0.5)" : "1px solid rgba(100,116,139,0.3)",
                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px",
              }}>
              📄
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
              placeholder={pdfContext ? "Ask about your PDF, or request a quiz on it..." : `Ask about ${selectedSubject}, or request a quiz...`}
              rows={1}
              style={{
                flex: 1, background: "transparent", border: "none",
                color: "#e2e8f0", lineHeight: "1.6", fontFamily: "Georgia, serif",
                fontSize: "16px", maxHeight: "120px", overflowY: "auto",
              }}
              onInput={e => {
                e.target.style.height = "auto";
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
              }}
            />
            <button onClick={() => sendMessage(input)} disabled={loading || !input.trim()}
              style={{
                width: "40px", height: "40px", borderRadius: "12px",
                background: loading || !input.trim() ? "rgba(51,65,85,0.5)" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                border: "none", cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "16px", color: "white", flexShrink: 0,
              }}>
              {loading ? "⏳" : "➤"}
            </button>
          </div>
          <p style={{ color: "#334155", fontSize: "11px", textAlign: "center", marginTop: "8px" }}>
            EduMind · Groq LLaMA 3.3 · 📄 PDF upload · Enter to send
          </p>
        </div>
      </div>
    </div>
  );
}