const axios = require('axios');

const BASE_URL = 'http://localhost:8001/api';

async function testTranslate() {
    try {
        console.log("Testing /translate...");
        const res = await axios.post(`${BASE_URL}/translate`, {
            text: "Hello, where is the station?",
            targetLang: "Spanish"
        });
        console.log("✅ Translate Success:", res.data);
    } catch (err) {
        console.error("❌ Translate Failed:", err.response?.data || err.message);
    }
}

async function testPackingList() {
    try {
        console.log("\nTesting /packing-list...");
        const res = await axios.post(`${BASE_URL}/packing-list`, {
            destination: "Goa",
            duration: "3",
            activity: "Beach Party"
        });
        console.log("✅ Packing List Success:", JSON.stringify(res.data, null, 2));
    } catch (err) {
        console.error("❌ Packing List Failed:", err.response?.data || err.message);
    }
}

async function testHiddenGems() {
    try {
        console.log("\nTesting /hidden-gems...");
        const res = await axios.get(`${BASE_URL}/hidden-gems?location=Goa`);
        console.log("✅ Hidden Gems Success:", JSON.stringify(res.data, null, 2));
    } catch (err) {
        console.error("❌ Hidden Gems Failed:", err.response?.data || err.message);
    }
}

async function runTests() {
    await testTranslate();
    await testPackingList();
    await testHiddenGems();
}

runTests();
