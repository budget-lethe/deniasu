const express = require("express");
const router = express.Router();
const multer = require('multer');
const upload = multer(); // handles multipart data

const bcrypt = require("bcrypt");
const crypto = require("crypto");

// Import the database pool you exported from database.js
const db = require('@config/database');
const geoLookup = require('@config/geoip');
const clientIp = require('@lib/clientIp');

router.post("/", upload.none(), async (req, res) => {
    // Safely extract username and user_email from the request body
    // Adjusting these names if your frontend sends them differently (e.g., req.body.username)
    const userData = req.body.user
    const check = req.body.check
    const username = userData["username"] ; const user_email = userData["user_email"] ; const password = userData["password"]
    // Initialize your error response structure
    const errors = {
        username: [],
        user_email: [],
        password: []
    };

    try {
        const [rows] = await db.execute(
            'SELECT username, email FROM users WHERE username = ? OR email = ?',
            [username, user_email]
        );

        if (rows.length > 0) {
            const isUsernameTaken = rows.some(row => row.username === username);
            const isEmailTaken = rows.some(row => row.email === user_email);

            if (isUsernameTaken) {
                errors.username.push("This username is already taken.");
            }
            if (isEmailTaken) {
                errors.user_email.push("This email address is already registered.");
            }
        }

        // check if password has been broken by client (thanks game ...)
        if (password.includes("*")) {
            errors.password.push("Password cannot contain '*' (if you didn't write any, the field got corrupted). Please clear the field and type it in one go.")
        }
        if(password.length < 8) {
            errors.password.push("Password must have at least 8 characters.")
        }



        // 3. If there are any errors in username or email, return the 422 response
        if (errors.username.length > 0 || errors.user_email.length > 0 || errors.password.length > 0) {
            return res.status(422).json({
                "form_error": {
                    "user": {
                        "username": errors.username.length > 0 ? [ errors.username[0] ] : [  ],
                        "user_email": errors.user_email.length > 0 ? [ errors.user_email[0] ] : [  ],
                        "password": errors.password.length > 0 ? [ errors.password[0] ] : [  ]
                    }
                }
            });
        }

        // 4. If everything is clear, proceed with registration/success logic
        if (check == 1) {
        return res.status(200).send("Verification proceeded successfully");
        }
        else {
            const geo = await geoLookup(clientIp(req));

            const md5Password = crypto
                .createHash("md5")
                .update(password, "utf8")
                .digest("hex");

            const passwordHash = await bcrypt.hash(md5Password, 12);

            // Destructure [result] to properly capture the query metadata array returned by mysql2
            const [result] = await db.execute(
                `INSERT IGNORE INTO users (
                    username,
                    username_safe,
                    password_hash,
                    email,
                    country,
                    privileges
                ) VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    username,
                    username.toLowerCase(),
                    passwordHash, // Keeping your original dual bcrypt(md5) hash
                    user_email,
                    geo?.country?.iso_code ?? "XX",
                    1 | 4
                ]
            );
            if (result.affectedRows === 0) {
                return res.status(409).json({
                    error: "User already exists."
                });
            }
            res.status(200).send("Registered successfully!");
        }

    } catch (error) {
        console.error("Database validation error:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
});

module.exports = router;