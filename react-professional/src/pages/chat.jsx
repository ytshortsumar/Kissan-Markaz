import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";

// ──────────────────────────────────────────────
// Step 1: Socket.IO server se connect karos
// ──────────────────────────────────────────────
const socket = io("http://localhost:5001");

export default function Chat() {
  // ── State Variables ──────────────────────────
  const [username, setUsername]       = useState("");      // user ka naam
  const [inputName, setInputName]     = useState("");      // naam input field
  const [message, setMessage]         = useState("");      // message input field
  const [messages, setMessages]       = useState([]);      // saare messages ki list
  const [onlineUsers, setOnlineUsers] = useState([]);      // online users ki list
  const [joined, setJoined]           = useState(false);   // kya user join kar chuka hai?

  const messagesEndRef = useRef(null); // auto-scroll ke liye

  // ── Step 2: Socket Events suno (useEffect) ───
  useEffect(() => {
    // Jab koi naya message aaye
    socket.on("receive_message", (data) => {
      setMessages((prev) => [...prev, { type: "message", ...data }]);
    });


  
    // Jab koi user join kare
    socket.on("user_joined", (data) => {
      setOnlineUsers(data.onlineUsers);
      setMessages((prev) => [...prev, { type: "info", text: data.message }]);
    });

    // Jab koi user chale jaye
    socket.on("user_left", (data) => {
      setOnlineUsers(data.onlineUsers);
      setMessages((prev) => [...prev, { type: "info", text: data.message }]);
    });

    // Cleanup: component unmount hone par events band karo
    return () => {
      socket.off("receive_message");
      socket.off("user_joined");
      socket.off("user_left");
    };
  }, []);

  // ── Auto scroll jab naya message aaye ────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Step 3: User chat join kare ──────────────
  const handleJoin = () => {
    if (!inputName.trim()) return alert("Please enter your name!");
    setUsername(inputName.trim());
    socket.emit("user_joined", inputName.trim()); // Server ko naam bhejo
    setJoined(true);
  };

  // ── Step 4: Message bhejo ─────────────────────
  const handleSend = () => {
    if (!message.trim()) return;

    socket.emit("send_message", {
      username: username,
      message: message.trim(),
    });

    setMessage(""); // input clear karo
  };

  // Enter key press karne par bhi send ho
  const handleKeyPress = (e) => {
    if (e.key === "Enter") handleSend();
  };

  // ── UI: Agar join nahi kiya to naam puchho ────
  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-2xl p-10 w-96 text-center">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">💬 Chat App</h1>
          <p className="text-gray-500 mb-6">Socket.IO se bana real-time chat!</p>

          <input
            type="text"
            placeholder="Apna naam likho..."
            value={inputName}
            onChange={(e) => setInputName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            className="w-full border-2 border-blue-300 rounded-xl px-4 py-3 text-lg focus:outline-none focus:border-blue-500 mb-4"
          />
          <button
            onClick={handleJoin}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 rounded-xl text-lg transition"
          >
            Join Chat 🚀
          </button>
        </div>
      </div>
    );
  }

  // ── UI: Chat Screen ───────────────────────────
  return (
    <div className="min-h-screen bg-gray-100 flex">

      {/* Left: Online Users Sidebar */}
      <div className="w-64 bg-white shadow-lg p-5 flex flex-col">
        <h2 className="text-xl font-bold text-gray-700 mb-1">Online Users</h2>
        <p className="text-sm text-green-500 mb-4">● {onlineUsers.length} online</p>

        <div className="flex-1 overflow-y-auto space-y-2">
          {onlineUsers.map((user, i) => (
            <div
              key={i}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
                user === username ? "bg-blue-100 font-bold" : "bg-gray-50"
              }`}
            >
              <span className="text-green-500 text-xs">●</span>
              <span className="text-gray-700 text-sm">
                {user} {user === username ? "(You)" : ""}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Chat Area */}
      <div className="flex-1 flex flex-col">

        {/* Header */}
        <div className="bg-blue-500 text-white px-6 py-4 shadow flex items-center gap-3">
          <span className="text-2xl">💬</span>
          <div>
            <h1 className="text-xl font-bold">Group Chat</h1>
            <p className="text-sm opacity-80">Hello, {username}! 👋</p>
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {messages.length === 0 && (
            <p className="text-center text-gray-400 mt-20">
              Koi message nahi abhi tak... Pehla message bhejo! 😊
            </p>
          )}

          {messages.map((msg, i) => {
            // Info message (join/leave)
            if (msg.type === "info") {
              return (
                <div key={i} className="text-center text-sm text-gray-400 italic">
                  {msg.text}
                </div>
              );
            }

            // Chat message
            const isMe = msg.username === username;
            return (
              <div key={i} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-xs lg:max-w-md ${isMe ? "items-end" : "items-start"} flex flex-col`}>
                  {/* Username (sirf dusron ka dikhao) */}
                  {!isMe && (
                    <span className="text-xs text-gray-500 mb-1 ml-1">{msg.username}</span>
                  )}
                  {/* Message Bubble */}
                  <div
                    className={`px-4 py-2 rounded-2xl text-sm shadow ${
                      isMe
                        ? "bg-blue-500 text-white rounded-br-sm"
                        : "bg-white text-gray-800 rounded-bl-sm"
                    }`}
                  >
                    {msg.message}
                  </div>
                  {/* Time */}
                  <span className="text-xs text-gray-400 mt-1 mx-1">{msg.time}</span>
                </div>
              </div>
            );
          })}

          {/* Auto scroll anchor */}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="bg-white border-t px-6 py-4 flex gap-3">
          <input
            type="text"
            placeholder="Message likho..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            className="flex-1 border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-400 text-sm"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim()}
            className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white font-bold px-6 py-3 rounded-xl transition"
          >
            Send 📤
          </button>
        </div>

      </div>
    </div>
  );
}