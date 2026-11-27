const dns = require("node:dns");

// Use Google DNS for MongoDB SRV lookups
dns.setServers([
    "8.8.8.8",
    "8.8.4.4"
]);



require('dotenv').config(); // must stay first: other files read process.env
const express = require('express');
const cors = require('cors');

const connectDatabase = require('./database');
const { errorHandler } = require('./middleware/errorHandler');
const { startStatsFanIn } = require('./controller/Stats_controller');

const app = express();
app.use(cors()); // all origins, all headers (including x-user-id)
app.use(express.json());

app.use('/api/auth', require('./routes/Authentication_router'));
app.use('/api/instances', require('./routes/Create_instance_router'));
app.use('/api/stats', require('./routes/Stats_router'));
app.use('/api/history', require('./routes/History_router'));

app.use(errorHandler); // must be last

connectDatabase()
  .then(() => {
    app.listen(process.env.PORT, () => {
      console.log(`CloudSync backend running on port ${process.env.PORT}`);
    });
    startStatsFanIn(); // start listening to the services' stats
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });