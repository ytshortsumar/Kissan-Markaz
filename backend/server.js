import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Load env vars FIRST before any other imports that may use them
dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

import connectdb from "./config/db.js";
import http, { createServer } from "http";
import { Server } from "socket.io";
import authRoute from "./routes/Auth/authRoutes.js";
import authReview from "./routes/Review/Review.js";
import availabilityRoute from "./routes/Availability/availabilityRoutes.js";
import bookingRoute from "./routes/Booking/bookingRoutes.js";
import paymentRoute from "./routes/Payment/paymentRoutes.js";
import operatorRoute from "./routes/Operator/operatorRoutes.js";
import notificationRoute from "./routes/Notification/notificationRoutes.js";
import maintenanceRecordRoute from "./routes/MaintenanceRecord/maintenanceRecordRoutes.js";
import auditLogRoute from "./routes/AuditLog/auditLogRoutes.js";
import equipmentRoute from "./routes/Equipment/equipmentRoutes.js";
import disputeRoute from "./routes/Dispute/disputeRoutes.js";
import getUser from "./routes/Auth/userRoutes.js";

const app = express();

app.use(cors({
    origin: [],
    method : ["GET", "POST", "PUT","DELETE"],
    credentials :true
}
));
app.use(express.json());

// app.use((req,res,next)=>{
//     console.log("hello from middleware");
//     next();
// }) //in order to use middleware we use  app.use ..expression.json() is a built-in middleware function in Express. It parses incoming requests with JSON payloads and is based on body-parser. This middleware is available in Express v4.16.0 onwards.

app.use("/api/auth", authRoute);
app.use("/api/review", authReview);
app.use("/api/availability", availabilityRoute);
app.use("/api/booking", bookingRoute);
app.use("/api/payment", paymentRoute);
app.use("/api/operator", operatorRoute);
app.use("/api/notification", notificationRoute);
app.use("/api/maintenance-record", maintenanceRecordRoute);
app.use("/api/audit-log", auditLogRoute);
app.use("/api/equipment", equipmentRoute);
app.use("/api/dispute", disputeRoute);
app.use("/api/getUser", getUser);



// very basic method
app.get("/", (req, res) => res.status(200).send("Welcome to the Home Page!"));

const server = http.createServer(app);

const io =new Server(server,{ //Initialize Socket.IO
  cors:{
    origin: "*",
    methods: ["GET", "POST"]
  }
})

const onlineUsers =  {};


io.on("connection",(socket)=>{ //Detects whenever a new user connects to the chat..
console.log("new user connected");
console.log(socket.id);

socket.on("user_joinied",(username)=>{ //Waits for the frontend to send a username.
  onlineUsers[socket.id] = username;
  console.log(`${username} joined the chat`);


  io.emit("user_joined", { //io.emit() sends information to all connected users.
    message: `${username} joined the chat`,
    onlineUsers: Object.values(onlineUsers)
  });
});

socket.on("send_message", (data) =>{ //Waits for a user to send a message from the frontend.
  console.log("message recieved");


  io.emit("receive_message", { //Sends the message to all connected users.
    username: data.username,
    message: data.message,
    time: new Date().toLocaleTimeString()
  });
});


socket.on("disconnect", (socket) => { //Detects when a user closes the chat or disconnects.
  const username = onlineUsers[socket.id];
  delete onlineUsers[socket.id];
  console.log(`${username} disconnected`);


  io.emit("user_left", {
    message: `${username} left the chat`,
    onlineUsers: Object.values(onlineUsers)
  });
});



});
connectdb();

server.listen(5001, () => {
  console.log("server is running on port 5001");
});



