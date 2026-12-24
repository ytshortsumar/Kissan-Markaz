import Notification from "../../models/Notification.js";

export const addNotification = async (req, res) => {
  try {
    const user = req.body.user || req.user._id;
    const title = req.body.title?.trim();
    const message = req.body.message?.trim();
    const type = req.body.type || "system";

    if (!user || !title || !message) {
      return res.status(400).json({
        message: "User, title, and message are required",
      });
    }

    const notificationCreated = await Notification.create({
      user,
      title,
      message,
      type,
    });

    return res.status(201).json({
      message: "Notification Created Successfully",
      notification: notificationCreated,
    });
  } catch (error) {
    console.error("Add notification error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMyNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);

    return res.status(200).json({ notifications });
  } catch (error) {
    console.error("Get notifications error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true },
    );

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    return res.status(200).json({ notification });
  } catch (error) {
    console.error("Mark notification read error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
