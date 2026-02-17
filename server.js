// ==========================================
// 1. LIBRARIES & CONFIGURATION
// ==========================================
const { GoogleGenerativeAI } = require("@google/generative-ai");
const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const dns = require('dns'); // ✅ Added for DNS stability
require('dotenv').config();

// Fix for MongoDB "ECONNREFUSED" on some networks
dns.setServers(['8.8.8.8', '8.8.4.4']);

console.log("🚀 Server script started...");
const app = express();
const server = http.createServer(app);

// 2. Socket.io with CORS
const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increased limit for images
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ==========================================
// 3. DATABASE CONNECTION & SCHEMAS
// ==========================================
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("------------------------------------");
        console.log("🚀 TRIPMATE DATABASE CONNECTED!");
        console.log("------------------------------------");
    })
    .catch(err => {
        console.log("------------------------------------");
        console.log("❌ MongoDB Connection Error!");
        console.log("Reason:", err.message);
        console.log("Tip: Check your MongoDB Atlas Network Access (Whitelist 0.0.0.0)");
        console.log("------------------------------------");
    });

// Itinerary Model
const Itinerary = mongoose.model('Itinerary', new mongoose.Schema({
    place: String,
    cost: String,
    reason: String,
    dateAdded: { type: Date, default: Date.now }
}));

// Expense Model
const Expense = mongoose.model('Expense', new mongoose.Schema({
    description: String,
    amount: Number,
    payer: String,
    splitWith: [String],
    perPerson: String,
    date: { type: Date, default: Date.now }
}));

// User Model
const User = mongoose.model('User', new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String
}));

// Trip Model
const Trip = mongoose.model('Trip', new mongoose.Schema({
    name: String,
    destination: String,
    dates: String,
    members: Number,
    status: { type: String, default: 'Upcoming' }, // Active, Upcoming, Completed
    createdAt: { type: Date, default: Date.now }
}));

// ==========================================
// 4. API ROUTES
// ==========================================

// --- Authentication ---
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) return res.status(400).json({ error: "Missing fields" });

        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ error: "Email already exists" });

        const newUser = new User({ name, email, password }); // Note: Add hashing for production!
        await newUser.save();

        res.status(201).json({
            token: "mock-token-" + newUser._id,
            user: { id: newUser._id, name: newUser.name, email: newUser.email }
        });
    } catch (err) {
        res.status(500).json({ error: "Registration failed: " + err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user || user.password !== password) {
            return res.status(401).json({ error: "Invalid credentials" });
        }

        res.json({
            token: "mock-token-" + user._id,
            user: { id: user._id, name: user.name, email: user.email }
        });
    } catch (err) {
        res.status(500).json({ error: "Login failed" });
    }
});

// --- AI Planning (Gemini) ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/ai-suggest', async (req, res) => {
    const { prompt, currentBudget } = req.body;
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });
        const fullPrompt = `Plan a trip to ${prompt} with budget ₹${currentBudget}. Return ONLY JSON. Format: {"suggestions": [{"place": "Name", "cost": "Price", "reason": "Text"}], "advice": "Tip"}`;

        const result = await model.generateContent(fullPrompt);
        const responseText = result.response.text();
        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        console.log(`✅ AI Success for: ${prompt}`);
        res.json(finalData);
    } catch (err) {
        res.status(500).json({ error: "AI Error", details: err.message });
    }
});

// --- Itinerary Management ---
app.post('/api/itinerary', async (req, res) => {
    try {
        const newItem = new Itinerary(req.body);
        await newItem.save();
        console.log(`📍 Place Saved: ${req.body.place}`);
        res.status(201).json({ message: "Saved! 📍" });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.get('/api/itinerary', async (req, res) => {
    try {
        const items = await Itinerary.find().sort({ dateAdded: -1 });
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: "Could not fetch itinerary" });
    }
});

// --- Trip Management ---
app.get('/api/trips', async (req, res) => {
    try {
        const trips = await Trip.find().sort({ createdAt: -1 });
        res.json(trips);
    } catch (err) {
        res.status(500).json({ error: "Could not fetch trips" });
    }
});

app.post('/api/trips', async (req, res) => {
    try {
        const newTrip = new Trip(req.body);
        await newTrip.save();
        res.status(201).json(newTrip);
    } catch (err) {
        res.status(400).json({ error: "Could not save trip" });
    }
});

app.delete('/api/trips/:id', async (req, res) => {
    try {
        await Trip.findByIdAndDelete(req.params.id);
        res.json({ message: "Trip deleted" });
    } catch (err) {
        res.status(500).json({ error: "Could not delete trip" });
    }
});

// --- Expense Splitting ---
app.post('/api/expenses', async (req, res) => {
    try {
        const { description, amount, splitWith } = req.body;
        const share = amount / (splitWith.length + 1);
        const newExpense = new Expense({
            ...req.body, perPerson: share.toFixed(2)
        });
        await newExpense.save();
        console.log(`💸 Expense Saved: ${description}`);
        res.status(201).json({ message: "Expense added!", eachPersonOwes: share.toFixed(2) });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.get('/api/expenses', async (req, res) => {
    try {
        const expenses = await Expense.find().sort({ date: -1 });
        res.json(expenses);
    } catch (err) {
        res.status(500).json({ error: "Could not fetch expenses" });
    }
});

app.delete('/api/expenses/:id', async (req, res) => {
    try {
        await Expense.findByIdAndDelete(req.params.id);
        res.json({ message: "Expense deleted" });
    } catch (err) {
        res.status(500).json({ error: "Could not delete expense" });
    }
});

app.delete('/api/expenses', async (req, res) => {
    try {
        await Expense.deleteMany({});
        res.json({ message: "All expenses cleared" });
    } catch (err) {
        res.status(500).json({ error: "Could not clear expenses" });
    }
});

// --- Price Checking (Gemini AI) ---
app.get('/api/price-check', async (req, res) => {
    const { query, location } = req.query;
    if (!query) return res.status(400).json({ error: "Query required" });

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });
        const prompt = `Identify the item "${query}" in the context of a tourist in "${location || 'Goa'}".
        Provide a list of 3-5 popular brands, providers, or types for this item/service with their fair price ranges in local currency (₹).
        
        Return ONLY JSON format: 
        { 
            "items": [
                {
                    "name": "Brand/Type Name (e.g. Uber, Local Taxi, or Samsung TV)",
                    "price": "e.g. ₹200 - ₹300",
                    "description": "Short spec or context (e.g. 'AC Hatchback' or '32-inch LED')"
                }
            ],
            "source": "Gemini AI Estimate"
        }
        
        Answer within strict JSON.`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        res.json(finalData);
    } catch (err) {
        console.error("Gemini Price Check Error:", err.message);
        res.status(500).json({ error: "Failed to fetch price estimate" });
    }
});

// --- AI Translator ---
app.post('/api/translate', async (req, res) => {
    const { text, targetLang, image } = req.body;
    if ((!text && !image) || !targetLang) return res.status(400).json({ error: "Text/Image and target language required" });

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });

        let promptParts = [];
        if (text) {
            promptParts.push(`Translate "${text}" to ${targetLang}.`);
        }
        if (image) {
            promptParts.push(`Translate the text in this image to ${targetLang}.`);
            promptParts.push({
                inlineData: {
                    data: image,
                    mimeType: "image/jpeg",
                },
            });
        }

        promptParts.push(`Return ONLY JSON: 
        {
            "translatedText": "The translation",
            "pronunciation": "Phonetic pronunciation if applicable (optional)"
        }`);

        const result = await model.generateContent(promptParts);
        const responseText = result.response.text();
        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        res.json(finalData);
    } catch (err) {
        console.error("Translation Error:", err); // Log full error object
        if (err.response) {
            console.error("Gemini Response Error:", JSON.stringify(err.response, null, 2));
        }
        res.status(500).json({ error: "Translation failed", details: err.message });
    }
});

// --- Smart Packing List ---
app.post('/api/packing-list', async (req, res) => {
    const { destination, duration, activity } = req.body;
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });
        const prompt = `Create a packing list for a ${duration} day trip to ${destination} for ${activity}.
        Return ONLY JSON with categories:
        {
            "categories": [
                {
                    "name": "Category Name (e.g. Clothing)",
                    "items": ["Item 1", "Item 2"]
                }
            ]
        }`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        res.json(finalData);
    } catch (err) {
        console.error("Packing List Error:", err.message);
        res.status(500).json({ error: "Failed to generate packing list" });
    }
});

// --- Hidden Gems Discovery ---
app.get('/api/hidden-gems', async (req, res) => {
    const { location } = req.query;
    if (!location) return res.status(400).json({ error: "Location required" });

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });
        const prompt = `Suggest 3-5 hidden gems or offbeat non-touristy places in "${location}".
        Return ONLY JSON:
        {
            "places": [
                {
                    "name": "Place Name",
                    "type": "Type (e.g. Cafe, Beach, Viewpoint)",
                    "description": "Why it's special",
                    "coordinates": {"lat": 0, "lng": 0} (optional approximation)
                }
            ]
        }`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        res.json(finalData);
    } catch (err) {
        console.error("Hidden Gems Error:", err.message);
        res.status(500).json({ error: "Failed to find hidden gems" });
    }
});

io.on('connection', (socket) => {
    console.log('✨ Device Online:', socket.id);

    socket.on('joinTrip', (tripId) => {
        socket.join(tripId);
        console.log(`👤 Joined Trip: ${tripId}`);
    });

    socket.on('updateLocation', (data) => {
        // Broadcast to others in the same trip room
        socket.to(data.tripId).emit('locationChanged', data);
    });

    socket.on('disconnect', () => console.log('👋 Device Offline'));
});

// ==========================================
// 6. START SERVER
// ==========================================
const PORT = process.env.PORT || 8000;
console.log(`Attempting to listen on port ${PORT}...`);
server.listen(PORT, '0.0.0.0', () => {
    console.log("------------------------------------");
    console.log(`🚀 TRIPMATE LIVE ON PORT ${PORT}`);
    console.log("------------------------------------");
});