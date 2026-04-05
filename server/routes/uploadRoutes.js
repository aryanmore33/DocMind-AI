// import express from "express";
// import { upload } from "../middlewares/uploadMiddleware.js";
// import { uploadDocument } from "../controllers/uploadController.js";

const express = require('express');
const { upload } = require('../middlewares/uploadMiddleware');
const { uploadDocument } = require('../controllers/uploadController');

const router = express.Router();

router.post("/document", upload.single("file"), uploadDocument);

module.exports = router;