import { Router } from "express";
import { authenticate } from "../helpers/authenticate";
import { authorize } from "../helpers/authorize";
import { getStats } from "../services/stats";

const router = Router();

/* GET the dashboard's numbers: billed this month and last, unpaid, overdue, open worksheets */
// Every role that sees the invoices: the numbers are only their sums
router.get("/", authenticate, authorize(["admin", "user"]), async (req, res) => {
    res.json(await getStats(req));
});

export default router;
