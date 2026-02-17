const axios = require('axios');

async function testTrips() {
    try {
        const res = await axios.get('http://127.0.0.1:8001/api/trips');
        console.log('Trips API Status:', res.status);
        console.log('Trips Data:', res.data);
    } catch (err) {
        console.error('Trips API Error Code:', err.code);
        console.error('Trips API Error Message:', err.message);
        if (err.response) {
            console.error('Response Status:', err.response.status);
        }
    }
}

testTrips();
