const express = require("express");
const jsonwebtoken = require("jsonwebtoken");
const authMiddleware = require("../authMiddleware");
const crypto = require("crypto");
const Mailjet = require("node-mailjet");

const User = require("../models/user");

const authRouter = express.Router();


// User register
authRouter.post("/register", async (req, res) => {
  try {
    const user = await User.findOne(
      { $or: [{ username: req.body.username }, { email: req.body.email }] }
    );

    if (user) {
      res.status(400).json({
        error: "Email/username already exists",
      });
      return;
    }

    if (req.body.username && req.body.email && req.body.password) {
      const newUser = new User({
        username: req.body.username,
        email: req.body.email,
        password: req.body.password,
      });

      const savedUser = await newUser.save();
      res.json(savedUser);
    } else {
      res.sendStatus(200);
    }
  } catch (err) {
    res.status(500).json(err);
  }
});

// User login
authRouter.post("/login", async (req, res) => {
  try {
    const user = await User.findOne({
      username: req.body.username,
      password: req.body.password,
    });

    if (!user) {
      res.sendStatus(401);
      return;
    }

    return res.json({
      token: jsonwebtoken.sign(
        { user_id: user._id },
        req.app.locals.JWT_SECRET
      ),
    });
  } catch (err) {
    res.sendStatus(401);
  }
});

// verify if the token is correct (for authGuard)
authRouter.get("/verify-token", authMiddleware, (req, res) => {
  res.status(200).json({
    message: "Token is valid",
    authenticated: true,
    user: req.jwtInfo.user_id,
  });
});

// NOT USED YET 

// Forgot password -- create recoverPasswordToken - send mailjet to confirm -
authRouter.post("/forgot-password", async (req, res) => {
  console.log(req.body);

  try {
    const user = await User.findOne({
      email: req.body.email,
    });

    if (!user) {
      res.sendStatus(404);
      return;
    }

    let hash = crypto
      .createHash("md5")
      .update(Date.now() + user._id)
      .digest("hex");

    user.set({ recoverPasswordToken: hash });
    const savedUser = await user.save();
    forgotPasswordSuccess(req, res, savedUser);
  } catch (err) {
    res.sendStatus(404);
  }
});

const forgotPasswordSuccess = (req, res, user) => {
  const recoverPassUrl =
    "http://localhost:8080/new-password/" + user.recoverPasswordToken;
  const mailjet = new Mailjet({
    apiKey: "XXXXXXXXXXXXXX",
    apiSecret: "XXXXXXXXXXXXXX",
  });

  const request = mailjet
    .post("send", { version: "v3.1" })
    .request({
      Messages: [
        {
          From: {
            Email: "newpassword@glit.com",
            Name: "Glitter",
          },
          To: [
            {
              Email: user.email,
              Name: user.username,
            },
          ],
          Subject: "Recover your password",
          TextPart: "asdasdasd",
          HTMLPart:
            "Hi " +
            user.username +
            ', <br/><br/>To recover your password click <a href="' +
            recoverPassUrl +
            '">here</a> or copy-paste this link in your browser:<br/><br/>' +
            recoverPassUrl,
        },
      ],
    })
    .then((result) => {
      console.log(result);
      res.sendStatus(200);
    })
    .catch((err) => {
      console.log(err);
      res.sendStatus(500);
    });
};

// reset password once obtained mailjet and confirmed recoverPasswordToken
authRouter.post("/reset-password", async (req, res) => {
  console.log(req.body);
  res.status(200);

  if (!req.body.recoverPasswordToken || !req.body.password) {
    res.sendStatus(404);
    return;
  }

  try {
    const user = await User.findOne({
      recoverPasswordToken: req.body.recoverPasswordToken,
    });

    if (!user) {
      res.sendStatus(404);
      return;
    }

    user.set({
      password: req.body.password,
      recoverPasswordToken: "",
    });
    await user.save();
    res.sendStatus(200);
  } catch (err) {
    res.sendStatus(404);
  }
});



module.exports = authRouter;
