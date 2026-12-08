import { Router } from "express";
import {
    getLast,
    getMultiplePerCustomer,
    getSingle,
    postSingle,
    putSingle,
    deleteSingleItem,
    markAsPaid,
    putSingleData,
    putSingleItem
} from "../services/invoice";
import { authorize } from "../helpers/authorize";
import { authenticate } from "../helpers/authenticate";
import { isRowId, requireIds, requireParams } from "../helpers/routeParams";
import { postInvoiceFromOffer } from "../services/offerInvoice";

const router = Router();

/* GET invoice data */
router.get("/last/", authenticate, authorize(["admin", "user"]), async (req, res) => {
    res.json(await getLast(req));
});

/* GET invoices data for customer */
// :page is "all" (the open invoices of :customer) or the id of one invoice
router.get(
    ["/:page", "/:page/:customer"],
    authenticate,
    authorize(["admin", "user"]),
    requireParams(({ page, customer }) =>
        page === "all"
            ? isRowId(customer)
            : isRowId(page) && (customer === undefined || isRowId(customer))
    ),
    async (req, res) => {
        const { page } = req.params;

        if (page === "all") {
            res.json(await getMultiplePerCustomer(req));
        } else {
            res.json(await getSingle(req));
        }
    }
);

/* POST new invoice - add worksheet to NEW invoice */
router.post("/", authenticate, authorize(["admin", "user"]), async (req, res) => {
    res.json(await postSingle(req));
});

/* PUT add new item to invoice */
router.put("/:id", authenticate, authorize(["admin", "user"]), async (req, res) => {
    res.json(await putSingle(req));
});

/* POST make a new invoice from an offer, which stays as it is and points to the invoice */
router.post(
    "/from-offer/:id",
    authenticate,
    authorize(["admin", "user"]),
    requireIds("id"),
    async (req, res) => {
        res.json(await postInvoiceFromOffer(req));
    }
);

/* PUT update invoice data */
router.put("/", authenticate, authorize(["admin", "user"]), async (req, res) => {
    res.json(await putSingleData(req));
});

/* PUT update item quantity or mark as paid */
// :invoiceId is "paid" to mark the invoice with id :id as paid, otherwise the invoice of the line :id
router.put(
    "/:invoiceId/:id",
    authenticate,
    authorize(["admin", "user"]),
    requireParams(
        ({ invoiceId, id }) => isRowId(id) && (invoiceId === "paid" || isRowId(invoiceId))
    ),
    async (req, res) => {
        const {
            params: { invoiceId }
        } = req;

        if (invoiceId === "paid") {
            // mark as paid
            res.json(await markAsPaid(req));
        } else {
            // update single item quantity
            res.json(await putSingleItem(req));
        }
    }
);

/* DELETE item from invoice */
router.delete(
    "/:invoiceId/:id",
    authenticate,
    authorize(["admin", "user"]),
    requireIds("invoiceId", "id"),
    async (req, res) => {
        res.json(await deleteSingleItem(req));
    }
);

export default router;
