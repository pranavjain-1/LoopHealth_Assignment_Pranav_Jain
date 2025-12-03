import express from "express";
import cors from "cors";
import fetch from "node-fetch";

const app = express();
app.use(cors());
app.use(express.json());

const GROQ_API_KEY = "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";

app.post("/llm", async (req, res) => {
    // console.log("Hello")
    try {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${GROQ_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(req.body),
        });

        const data = await response.json();
        // console.log(data);
        res.json(data);

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server failed" });
    }
});

app.listen(3001, () => console.log("Server running on http://localhost:3001"));
