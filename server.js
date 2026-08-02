import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Ensure data directory exists
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

// Email transporter setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Get all messages (protected — admin page only)
app.get('/api/messages', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    if (!fs.existsSync(MESSAGES_FILE)) {
      return res.json([]);
    }
    const data = fs.readFileSync(MESSAGES_FILE, 'utf8');
    res.json(JSON.parse(data || '[]'));
  } catch (error) {
    res.status(500).json({ error: 'Failed to read messages' });
  }
});

// Delete ALL messages at once (protected — admin page only)
app.delete('/api/messages', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify([], null, 2), 'utf8');
    res.json({ success: true, message: 'All messages deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete messages' });
  }
});

// Delete a single message by id (protected — admin page only)
app.delete('/api/messages/:id', (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    if (!fs.existsSync(MESSAGES_FILE)) {
      return res.status(404).json({ error: 'No messages found' });
    }

    const data = fs.readFileSync(MESSAGES_FILE, 'utf8');
    let messages = JSON.parse(data || '[]');

    const updatedMessages = messages.filter((msg) => msg.id !== req.params.id);

    if (updatedMessages.length === messages.length) {
      return res.status(404).json({ error: 'Message not found' });
    }

    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(updatedMessages, null, 2), 'utf8');

    res.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

// Handle contact form submission (public — anyone can submit)
app.post('/api/contact', async (req, res) => {
  const { name, email, phone, message } = req.body;

  if (!name || !email || !phone || !message) {
    return res.status(400).json({ error: 'Name, email, phone, and message are required.' });
  }

  const newMessage = {
    id: Date.now().toString(),
    name,
    email,
    phone,
    message,
    timestamp: new Date().toISOString()
  };

  try {
    let messages = [];
    if (fs.existsSync(MESSAGES_FILE)) {
      const data = fs.readFileSync(MESSAGES_FILE, 'utf8');
      messages = JSON.parse(data || '[]');
    }

    messages.push(newMessage);
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf8');

    // // Send email notification automatically — no password needed, this is your own server emailing you
    // await transporter.sendMail({
    //   from: process.env.EMAIL_USER,
    //   to: process.env.EMAIL_USER,
    //   subject: `New contact form message from ${name}`,
    //   text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\n\nMessage:\n${message}`,
    // });

    res.status(201).json({
      success: true,
      message: 'Your message has been received! We will contact you soon.'
    });
  } catch (error) {
    console.error('Error saving message:', error);
    res.status(500).json({ error: 'Failed to save message. Please try again later.' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});