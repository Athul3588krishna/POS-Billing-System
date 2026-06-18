const router = require("express").Router();
const { createInvoice, getInvoices, voidInvoice } = require("../controllers/invoiceController");
const { auth, requireRole } = require("../middleware/authMiddleware");

router.post("/", auth, createInvoice);
router.get("/", auth, requireRole("owner", "staff"), getInvoices);
router.put("/:id/void", auth, requireRole("owner"), voidInvoice);

module.exports = router;
