import { getInvoices, keywordOf } from "../routes/_getters";
import { getGeneralMultiple } from "./_helpers";
import { tenantOf } from "../helpers/tenant";
import type { Request } from "express";
import { invoiceTypes } from "../helpers/resourceInput";

export const getMultiple = async (request: Request) => {
    const {
        query: { customer, keyword, type }
    } = request;
    // Anything but the two types lists both, as before the filter
    const invoiceType = invoiceTypes.find((known) => known === type) ?? null;
    const { sql, totalSql, params } = getInvoices({
        tenantId: tenantOf(request),
        keyword: keywordOf(keyword),
        customerId: customer ? Number(customer) : null,
        invoiceType
    });

    return await getGeneralMultiple({
        request,
        sql,
        params,
        totalSql,
        type: "invoices"
    });
};
