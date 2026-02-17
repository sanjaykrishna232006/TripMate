require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function run() {
    console.log("Starting reproduction script...");
    if (!process.env.GEMINI_API_KEY) {
        console.error("❌ GEMINI_API_KEY is missing in .env");
        return;
    }

    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-flash-lite-latest" });

        const query = "taxi";
        const location = "Goa";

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

        console.log("Sending request to Gemini...");
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        console.log("Raw Response:", responseText);

        const cleanText = responseText.replace(/```json|```/g, "").trim();
        const finalData = JSON.parse(cleanText);

        console.log("✅ Parsed JSON:", JSON.stringify(finalData, null, 2));

    } catch (err) {
        console.error("❌ Error:", err.message);
        const fs = require('fs');
        fs.writeFileSync('error.log', `Error: ${err.message}\n${err.stack}`);
    }
}

run();
