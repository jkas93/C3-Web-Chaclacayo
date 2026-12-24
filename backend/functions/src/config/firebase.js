const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');

setGlobalOptions({
    region: process.env.C3_FUNCTIONS_REGION || 'us-central1',
    maxInstances: 20
});

if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();
const messaging = admin.messaging();

module.exports = {
    admin,
    db,
    messaging
};
