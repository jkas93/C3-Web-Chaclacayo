require('./src/config/firebase');

module.exports = {
    ...require('./src/triggers/emergencias'),
    ...require('./src/triggers/tracking'),
    ...require('./src/callables/patrulleros'),
    ...require('./src/callables/operadores'),
    ...require('./src/callables/vecinos'),
    ...require('./src/callables/emergencias'),
    ...require('./src/callables/publicLinks'),
    ...require('./src/scheduled/slaWatcher'),
    ...require('./src/scheduled/retentionPolicy')
};
