const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Server is running");
});

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.u2f18g4.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    const db = client.db("eventPlatform");
    const eventsCollection = db.collection("events");
    const joinedEventsCollection = db.collection("joinedEvents");

    // Create Event
    app.post("/events", async (req, res) => {
      try {
        const result = await eventsCollection.insertOne(req.body);
        res.send({ success: true, insertedId: result.insertedId });
      } catch (err) {
        res
          .status(500)
          .send({ success: false, message: "Failed to create event" });
      }
    });

    // Get All Events or Filter by Type
    app.get("/events", async (req, res) => {
      const query = req.query.type ? { eventType: req.query.type } : {};
      const events = await eventsCollection.find(query).toArray();
      res.send(events);
    });

    // Get Event by ID
    app.get("/events/:id", async (req, res) => {
      try {
        const event = await eventsCollection.findOne({
          _id: new ObjectId(req.params.id),
        });
        if (!event) {
          return res
            .status(404)
            .send({ success: false, message: "Event not found" });
        }
        res.send(event);
      } catch (err) {
        res
          .status(500)
          .send({ success: false, message: "Failed to fetch event" });
      }
    });

    // Update Event
    app.put("/events/:id", async (req, res) => {
      try {
        const result = await eventsCollection.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: req.body }
        );
        if (result.modifiedCount > 0) {
          res.send({ success: true });
        } else {
          res.status(404).send({
            success: false,
            message: "Event not found or not modified",
          });
        }
      } catch (err) {
        res.status(500).send({ success: false, message: "Update failed" });
      }
    });

    // Delete Event
    app.delete("/events/:id", async (req, res) => {
      try {
        const result = await eventsCollection.deleteOne({
          _id: new ObjectId(req.params.id),
        });
        if (result.deletedCount > 0) {
          res.send({ success: true });
        } else {
          res.status(404).send({ success: false, message: "Event not found" });
        }
      } catch (err) {
        res.status(500).send({ success: false, message: "Delete failed" });
      }
    });

    // Join Event
    app.post("/events/joined-events", async (req, res) => {
      const { eventId, userEmail } = req.body;
      if (!eventId || !userEmail) {
        return res
          .status(400)
          .send({ success: false, message: "Missing eventId or userEmail" });
      }

      // Check if already joined
      const exists = await joinedEventsCollection.findOne({
        eventId,
        userEmail,
      });
      if (exists) return res.send({ success: false, alreadyJoined: true });

      const result = await joinedEventsCollection.insertOne({
        eventId,
        userEmail,
      });
      res.send({ success: true, insertedId: result.insertedId });
    });

    // Get Joined Events for a User
    app.get("/events/joined-events/:email", async (req, res) => {
      const email = req.params.email;
      const joined = await joinedEventsCollection
        .find({ userEmail: email })
        .toArray();

      try {
        const ids = joined.map((j) => new ObjectId(j.eventId));
        const events = await eventsCollection
          .find({ _id: { $in: ids } })
          .toArray();
        res.send({ success: true, events });
      } catch (err) {
        res
          .status(400)
          .send({ success: false, message: "Invalid event ID format" });
      }
    });

    // Cancel (Unjoin) Event
    app.delete("/events/joined-events/:eventId", async (req, res) => {
      const { eventId } = req.params;
      const { email } = req.query;

      if (!eventId || !email) {
        return res
          .status(400)
          .send({ success: false, message: "Missing eventId or email" });
      }

      const result = await joinedEventsCollection.deleteOne({
        eventId,
        userEmail: email,
      });

      if (result.deletedCount === 1) {
        res.send({ success: true });
      } else {
        res
          .status(404)
          .send({ success: false, message: "Event not found or not joined" });
      }
    });

    console.log("MongoDB connected, server running.");
  } catch (error) {
    console.error("Database error:", error);
  }
}

run().catch(console.dir);

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
