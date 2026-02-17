require('dotenv').config();
const fs = require('fs');

async function listModels() {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

        const response = await fetch(url);
        const data = await response.json();

        let output = "";
        if (data.models) {
            output += "--- START MODELS ---\n";
            data.models.forEach(m => {
                if (m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent')) {
                    output += m.name + "\n";
                }
            });
            output += "--- END MODELS ---\n";
        } else {
            output += "No models found: " + JSON.stringify(data);
        }

        fs.writeFileSync('available_models.txt', output);
        console.log("Written to available_models.txt");

    } catch (err) {
        console.error("Error:", err.message);
    }
}

listModels();
