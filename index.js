const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const path = require('path');

const app = express();
app.use(bodyParser.json());

// GitHub-এ আপলোড করা ছবি ও অডিও ফাইলগুলো সরাসরি ইন্টারনেট থেকে পাওয়ার জন্য
app.use(express.static(__dirname));

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'my_verify_token_123';
const RENDER_URL = process.env.RENDER_EXTERNAL_URL || 'https://my-messenger-what-one.onrender.com';

// কোন কোন ইউজারকে প্রথম মেসেজ পাঠানো হয়েছে তা মনে রাখার জন্য
const welcomedUsers = new Set();

// ১. Webhook ভেরিফিকেশন (Facebook-এর সাথে কানেক্ট করার জন্য)
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('WEBHOOK_VERIFIED');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// ২. মেসেজ রিসিভ ও অটো রিপ্লাই পাঠানো
app.post('/webhook', async (req, res) => {
  const body = req.body;

  if (body.object === 'page') {
    res.status(200).send('EVENT_RECEIVED');

    for (const entry of body.entry) {
      if (entry.messaging && entry.messaging.length > 0) {
        const event = entry.messaging[0];
        const senderId = event.sender.id;

        // ইকো বা নিজের পাঠানো মেসেজ ইগনোর করার জন্য
        if (event.message && event.message.is_echo) continue;

        if (event.message || event.postback) {
          // নতুন ইউজার হলে ওয়েলকাম প্যাকেজ (ছবি + অডিও) পাঠাবে
          if (!welcomedUsers.has(senderId)) {
            welcomedUsers.add(senderId);
            await sendWelcomePackage(senderId);
          }
        }
      }
    }
  } else {
    res.sendStatus(404);
  }
});

// ৩. ওয়েলকাম প্যাকেজ পাঠানোর ফাংশন
async function sendWelcomePackage(senderId) {
  const images = [
    'received_1595120538728569.jpeg',
    'received_1786417805725343.jpeg',
    'received_1905087640658334.jpeg',
    'received_3994072400887690.jpeg'
    // 'received_1078997814759559.jpeg'  <-- ৫ নম্বর ছবিটি আপলোড করলে শুরুর // মুছে দিও
  ];

  // একে একে ছবিগুলো পাঠানো
  for (const img of images) {
    await sendAttachment(senderId, 'image', `${RENDER_URL}/${img}`);
  }

  // সবশেষে ১ মিনিট ৩১ সেকেন্ডের ভয়েস (first_message.mp3) পাঠানো
  await sendAttachment(senderId, 'audio', `${RENDER_URL}/first_message.mp3`);
}

// ৪. Messenger-এ ছবি বা অডিও পাঠানোর মূল ফাংশন
async function sendAttachment(senderId, type, url) {
  try {
    await axios.post(
      `https://graph.facebook.com/v19.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
      {
        recipient: { id: senderId },
        message: {
          attachment: {
            type: type,
            payload: { url: url, is_reusable: true }
          }
        }
      }
    );
    console.log(`${type} sent successfully: ${url}`);
  } catch (error) {
    console.error(`Error sending ${type}:`, error.response ? error.response.data : error.message);
  }
}

app.get('/', (req, res) => {
  res.send('Messenger Bot is running!');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
