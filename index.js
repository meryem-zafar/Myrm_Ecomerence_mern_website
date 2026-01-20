import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import cors from "cors";
import path from "path";
import fs from "fs";
import jwt from "jsonwebtoken";

const app = express();
const port = 4000;

// ✅ Middleware
app.use(cors());
app.use(express.json());

// ✅ Ensure upload folder exists
const uploadDir = path.join(process.cwd(), "upload", "images");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log("📁 Created upload directory:", uploadDir);
}

// ✅ Serve uploaded images statically
app.use("/images", express.static(uploadDir));

// ✅ Multer storage setup
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, "image_" + Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

// ✅ MongoDB connection
mongoose
  .connect(
    "mongodb+srv://greatstackdev:MYRM@cluster0.fimk3jk.mongodb.net/ecommerce?retryWrites=true&w=majority"
    
  )
  .then(() => console.log("✅ MongoDB Connected Successfully"))
  .catch((err) => console.error("❌ MongoDB Connection Error:", err));

// ✅ Product Schema
const Product = mongoose.model("Product", {
  id: { type: Number, required: true },
  name: { type: String, required: true },
  image: { type: String, required: true },
  category: { type: String, required: true },
  new_price: { type: Number, required: true },
  old_price: { type: Number, required: true },
  date: { type: Date, default: Date.now },
});

// ✅ User Schema
const Users = mongoose.model("Users", {
  username: { type: String, required: true },
  email: { type: String, required: true },
  password: { type: String, required: true },
  cartData: { type: Object },
  date: { type: Date, default: Date.now },
});

// ✅ Test route
app.get("/", (req, res) => {
  res.send("✅ Server is running and MongoDB is connected!");
});

// ✅ Upload image endpoint
app.post("/upload", upload.single("image"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    const imageUrl = `http://localhost:${port}/images/${req.file.filename}`;
    res.json({ success: true, image_url: imageUrl });
  } catch (error) {
    console.error("❌ Upload Error:", error);
    res.status(500).json({ success: false, message: "Image upload failed" });
  }
});

// ✅ Add Product Endpoint
app.post("/addproduct", async (req, res) => {
  try {
    const { name, image, category, new_price, old_price } = req.body;

    if (!name || !image || !category || !new_price || !old_price) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const products = await Product.find({});
    const id = products.length > 0 ? products[products.length - 1].id + 1 : 1;

    const product = new Product({ id, name, image, category, new_price, old_price });
    await product.save();

    console.log("✅ Product saved:", product);
    res.json({ success: true, product });
  } catch (error) {
    console.error("❌ Add Product Error:", error);
    res.status(500).json({ success: false, message: "Server error while adding product" });
  }
});

// ✅ Get All Products
app.get("/allproducts", async (req, res) => {
  try {
    const products = await Product.find({});
    // Return only the array so frontend can do all_product.find(...)
    res.json(products);
  } catch (error) {
    console.error("❌ Get Products Error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch products" });
  }
});

// ✅ Delete Product by MongoDB _id
app.delete("/removeproduct/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Product.findByIdAndDelete(id);

    if (!deleted) {
      return res.json({ success: false, message: "Product not found" });
    }

    console.log(`🗑️ Product ${id} deleted`);
    res.json({ success: true });
  } catch (error) {
    console.error("❌ Delete Product Error:", error);
    res.status(500).json({ success: false, message: "Failed to delete" });
  }
});

// ✅ Signup endpoint
app.post("/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    let existing = await Users.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: "Email already exists" });
    }

    // Empty cart initialization
    let cart = {};
    for (let i = 0; i < 300; i++) cart[i] = 0;

    const user = new Users({ username, email, password, cartData: cart });
    await user.save();

    const token = jwt.sign({ userId: user.id }, "secret_ecom");
    res.json({ success: true, token, username: user.username });
  } catch (error) {
    console.error("❌ Signup Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ✅ Login endpoint
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    let user = await Users.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.password !== password) {
      return res.status(400).json({ success: false, message: "Invalid password" });
    }

    const token = jwt.sign({ userId: user.id }, "secret_ecom");
    res.json({ success: true, token, username: user.username });
  } catch (error) {
    console.error("❌ Login Error:", error);
    res.status(500).json({ success: false, message: "Server error during login" });
  }
});

// ✅ Start Server
app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
});
