import { useState, useRef, useEffect, useMemo } from "react";
import ReactMarkdown from "react-markdown";

function App() {
  const [prompt, setPrompt] = useState("");
  const [chats, setChats] = useState([]);
  const [currentChatId, setCurrentChatId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [search, setSearch] = useState("");

  const chatEndRef = useRef(null);

  const currentChat = useMemo(
    () => chats.find(c => c.id === currentChatId),
    [chats, currentChatId]
  );

  // Load chats
  useEffect(() => {
    const saved = localStorage.getItem("chats");
    if (saved) setChats(JSON.parse(saved));
  }, []);

  // Save chats
  useEffect(() => {
    localStorage.setItem("chats", JSON.stringify(chats));
  }, [chats]);

  // Auto scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentChat?.messages]);

  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(search.toLowerCase())
  );

  const createNewChat = (firstMsg = "") => {
    const newChat = {
      id: Date.now(),
      name: firstMsg.slice(0, 30) || "New Chat",
      messages: [],
      updatedAt: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    return newChat.id;
  };

  const updateMessages = (chatId, updater) => {
    setChats(prev =>
      prev.map(chat =>
        chat.id === chatId
          ? {
            ...chat,
            messages: updater(chat.messages),
            updatedAt: Date.now()
          }
          : chat
      )
    );
  };

  // ✅ Download chat
  const downloadChat = () => {
    if (!currentChat) return;

    const content = currentChat.messages
      .map(msg => `${msg.role.toUpperCase()}\n${msg.text}`)
      .join("\n\n");

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentChat.name || "chat"}.txt`;
    a.click();

    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (!prompt.trim() || loading) return;

    let chatId = currentChatId;

    if (!currentChat) {
      chatId = createNewChat(prompt);
    }

    const userMessage = { role: "user", text: prompt.trim() };

    updateMessages(chatId, msgs => [...msgs, userMessage]);

    setPrompt("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:5000/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [userMessage] })
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      let aiText = "";

      updateMessages(chatId, msgs => [...msgs, { role: "ai", text: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        aiText += decoder.decode(value);

        updateMessages(chatId, msgs => {
          const updated = [...msgs];
          updated[updated.length - 1] = {
            role: "ai",
            text: aiText
          };
          return updated;
        });
      }
    } catch {
      updateMessages(chatId, msgs => [
        ...msgs,
        { role: "ai", text: "⚠️ Error" }
      ]);
    }

    setLoading(false);
  };

  return (
    <div style={styles.app}>

      {/* Sidebar */}
      {showSidebar && (
        <div style={styles.sidebar}>
          <input
            placeholder="🔍 Search..."
            style={styles.search}
            onChange={e => setSearch(e.target.value)}
          />

          {filteredChats.map(chat => (
            <div
              key={chat.id}
              style={{
                ...styles.chatItem,
                background:
                  chat.id === currentChatId ? "#2a2b32" : "transparent"
              }}
              onClick={() => setCurrentChatId(chat.id)}
            >
              {chat.name}
            </div>
          ))}
        </div>
      )}

      {/* Main */}
      <div style={styles.main}>

        {/* Top Bar */}
        <div style={styles.topBar}>
          <div style={styles.topLeft}>
            <button
              style={styles.menuBtn}
              onClick={() => setShowSidebar(!showSidebar)}
            >
              ☰
            </button>

            <button
              style={styles.primaryBtn}
              onClick={() => createNewChat()}
            >
              + New Chat
            </button>
          </div>

          <div style={styles.topRight}>
            <button
              style={styles.secondaryBtn}
              onClick={downloadChat}
              disabled={!currentChat}
            >
              ⬇ Download
            </button>
          </div>
        </div>

        {/* Chat */}
        <div style={styles.chatBox}>
          <div style={styles.centerWrap}>
            {currentChat?.messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  ...styles.message,
                  alignSelf:
                    msg.role === "user" ? "flex-end" : "flex-start",
                  background:
                    msg.role === "user"
                      ? "#0b93f6"
                      : "transparent"
                }}
              >
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
            ))}

            {loading && <div style={styles.loading}>🤖 Thinking...</div>}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input */}
        <div style={styles.inputBox}>
          <div style={styles.inputWrapper}>
            <textarea
              style={styles.input}
              value={prompt}
              placeholder="Send a message..."
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />

            <button style={styles.sendBtn} onClick={handleSubmit}>
              Send
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

const styles = {
  app: {
    display: "flex",
    height: "100vh",
    background: "#343541",
    color: "#fff"
  },

  sidebar: {
    width: "260px",
    background: "#202123",
    padding: "10px"
  },

  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column"
  },

  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 16px",
    background: "#202123",
    borderBottom: "1px solid #2f3035"
  },

  topLeft: {
    display: "flex",
    alignItems: "center",
    gap: "10px"
  },

  topRight: {
    display: "flex",
    alignItems: "center"
  },

  menuBtn: {
    background: "transparent",
    border: "none",
    color: "#fff",
    fontSize: "18px",
    cursor: "pointer"
  },

  primaryBtn: {
    padding: "8px 14px",
    background: "#19c37d",
    border: "none",
    borderRadius: "6px",
    color: "#fff",
    cursor: "pointer"
  },

  secondaryBtn: {
    padding: "8px 14px",
    background: "#2a2b32",
    border: "1px solid #444",
    borderRadius: "6px",
    color: "#fff",
    cursor: "pointer"
  },

  chatBox: {
    flex: 1,
    overflowY: "auto",
    padding: "20px"
  },

  centerWrap: {
    maxWidth: "700px",
    margin: "0 auto",
    display: "flex",
    flexDirection: "column",
    gap: "20px"
  },

  message: {
    padding: "12px 16px",
    borderRadius: "8px",
    maxWidth: "75%",
    lineHeight: "1.6"
  },

  inputBox: {
    padding: "15px",
    borderTop: "1px solid #444"
  },

  inputWrapper: {
    maxWidth: "700px",
    margin: "0 auto",
    display: "flex",
    gap: "10px"
  },

  input: {
    flex: 1,
    padding: "12px",
    background: "#40414f",
    color: "#fff",
    border: "none",
    borderRadius: "6px"
  },

  sendBtn: {
    padding: "10px 16px",
    background: "#2976e1",
    border: "none",
    borderRadius: "6px",
    color: "#fff",
    cursor: "pointer"
  },

  search: {
    width: "100%",
    padding: "8px",
    marginBottom: "10px",
    background: "#40414f",
    color: "#fff",
    border: "none"
  },

  chatItem: {
    padding: "8px",
    cursor: "pointer"
  },

  loading: {
    opacity: 0.6
  }
};

export default App;