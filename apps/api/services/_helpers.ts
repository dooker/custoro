import { normalizeDate } from "../helper";
import { companyMailServer } from "./companyMail";
import fs from "node:fs";
import nodemailer, { type TransportOptions } from "nodemailer";
import { query, queryErrorMessage } from "../helper/query";
import { tenantOf } from "../helpers/tenant";
import type { QueryIF, TotalRow } from "../types";
import type { InvoiceIF, InvoiceItemIF } from "../types/invoice";
import type { AllowedEmailKey, EmailConfigIF, EmailConfigResult, EmailIF } from "../types/email";
import { applyPaging, getPaging, pageMeta } from "../routes/_getters";
import type { ProductIF } from "../types/product";
import type { Request } from "express";
import type {
    GetConfigIF,
    GetGeneralMultipleIF,
    PostGeneralSingleIF,
    ReplaceVariablesIF
} from "../types/general";
import type { QueryResult } from "../types/query";
import { allowedEmailKeys } from "../variables";
import { mailSender, mailTransportOptions } from "../helpers/mailTransport";
import { resolveInside } from "../helpers/pdfFiles";
import { uploadDir } from "../config/paths";
import type { UserIF } from "../types/user";

export const adjustProduct = (resource: ProductIF) => {
    resource.price = Number(resource.price.toFixed(4));
    resource.discountPrice = Number(resource.discountPrice.toFixed(4));

    return resource;
};

export const toSnakeCase = <T extends object>(obj: T): T =>
    Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [
            key.replace(/([A-Z])/g, "_$1").toLowerCase(),
            value
        ])
    ) as T;

export const toCamelCase = <T extends object>(obj: T): T =>
    Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [
            key.replace(/_([a-z])/g, (_, char) => char.toUpperCase()),
            value
        ])
    ) as T;

export const getInvoice = async (request: Request): Promise<QueryResult<InvoiceIF>> => {
    const {
        database,
        params: { page, id: rawId }
    } = request;
    const tenantId = tenantOf(request);
    const pageId = Array.isArray(page) ? page[0] : page;
    const idId = Array.isArray(rawId) ? rawId[0] : rawId;
    const id = idId || pageId;

    // Get invoice details. number_sort only exists for ordering the invoice list, so it is left out.
    // The customer_ columns are the customer as billed, copied when the invoice was marked as paid.
    const { success: invoiceSuccess, data: invoiceData } = await query<InvoiceIF>({
        database,
        sql: `SELECT id,
                     number,
                     customer_id,
                     create_date,
                     change_date,
                     invoice_date,
                     payment_type,
                     invoice_type,
                     locked,
                     vat,
                     sent_date,
                     hash,
                     filename,
                     payment_period,
                     customer_name,
                     customer_reg_number,
                     customer_vat_number,
                     customer_address,
                     customer_phone,
                     customer_email,
                     customer_department,
                     customer_payment_period,
                     invoiced_as,
                     -- An offer made into an invoice: that invoice's number; an invoice made from
                     -- an offer: the offer (issue 59)
                     (SELECT made.number
                      FROM invoices AS made
                      WHERE made.tenant_id = invoices.tenant_id
                        AND made.id = invoices.invoiced_as) AS invoiced_as_number,
                     (SELECT offer.id
                      FROM invoices AS offer
                      WHERE offer.tenant_id = invoices.tenant_id
                        AND offer.invoiced_as = invoices.id) AS from_offer,
                     (SELECT offer.number
                      FROM invoices AS offer
                      WHERE offer.tenant_id = invoices.tenant_id
                        AND offer.invoiced_as = invoices.id) AS from_offer_number
              FROM invoices
              WHERE tenant_id = ?
                AND id = ?;`,
        params: [tenantId, id],
        logger: "Get single invoice"
    });

    if (!invoiceSuccess || !invoiceData?.length) {
        return {
            success: false,
            message: "get.invoice"
        };
    }

    const invoice = toCamelCase(invoiceData[0]);

    // Get invoice items with product details
    const { success: itemsSuccess, data: items } = await query<InvoiceItemIF>({
        database,
        sql: `SELECT invoice_items.id,
                     invoice_items.quantity,
                     invoice_items.code,
                     invoice_items.name,
                     invoice_items.price,
                     invoice_items.discount_price as discountPrice,
                     invoice_items.unit,
                     invoice_items.comment
              FROM invoice_items
              WHERE tenant_id = ?
                AND invoice_id = ?;`,
        params: [tenantId, invoice.id],
        logger: "Get single invoice items"
    });

    if (!itemsSuccess) {
        return {
            success: false,
            message: "get.invoiceItems"
        };
    }

    const data = {
        ...toCamelCase<InvoiceIF>({
            ...invoice,
            createDate: normalizeDate(invoice.createDate),
            changeDate: normalizeDate(invoice.changeDate),
            invoiceDate: normalizeDate(invoice.invoiceDate)
        }),
        items
    };

    return {
        success: true,
        data: [data]
    };
};

export const sanitizeFilename = (filename: string) => {
    let sanitized = filename.replace(/ /g, "_");

    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, "_");
    sanitized = sanitized.replace(/^_+|_+$/g, "");

    return sanitized;
};

// The name comes from the database (users.avatar, the logo setting), so it is only trusted to name
// a file directly inside the upload folder, like PDFs in theirs: "../x" or "a/b" deletes nothing
export const deleteImageFile = (filename: string) => {
    if (!filename) {
        return;
    }

    const filePath = resolveInside(uploadDir, filename);

    if (!filePath) {
        console.error(
            `Not deleting an image outside the upload folder: ${JSON.stringify(filename)}`
        );

        return;
    }

    fs.unlink(filePath, (error) => {
        if (error) {
            console.error(`Error deleting the file: ${error}`);
        }
    });
};

/**
 * One page of a list: the matching rows are counted first, so a page past the end answers with
 * the last page instead of no rows; `sql` comes without its LIMIT (the page is known only then).
 */
export const getGeneralMultiple = async ({
    request,
    sql,
    params,
    totalSql,
    type
}: GetGeneralMultipleIF) => {
    const {
        database,
        query: { page, limit }
    } = request;
    const { success: totalSuccess, data: totalRows } = await query<TotalRow>({
        database,
        sql: totalSql,
        params,
        logger: `Count ${type}`
    });
    const meta = pageMeta(getPaging(page, limit), Number(totalRows?.[0]?.total ?? 0));

    if (!totalSuccess) {
        return { success: false, resource: [], meta };
    }

    const { success, data: rows } = await query({
        database,
        sql: applyPaging(sql, meta),
        params,
        logger: `Get multiple ${type}`
    });

    if (type === "products" && Array.isArray(rows)) {
        rows.forEach((element, index) => {
            rows[index] = adjustProduct(element as ProductIF);
        });
    }

    return { success, resource: rows, meta };
};

export const postGeneralSingle = async ({ sql, params, logger, database }: PostGeneralSingleIF) => {
    try {
        return await query({ database, sql, params, logger: `Add new ${logger}` }).then(
            (response) => {
                const { insertId, success } = response;

                if (insertId) {
                    return {
                        success,
                        insertId: insertId
                    };
                } else {
                    return response;
                }
            }
        );
    } catch (error) {
        // The details go to the log only; the client gets the generic key
        console.error(error);

        return {
            success: false,
            message: queryErrorMessage
        };
    }
};

export const putGeneralSingle = async ({ database, sql, params, logger: type }: QueryIF) => {
    try {
        const response = await query({ database, sql, params, logger: `Update single ${type}` });

        // No row of the caller's company has that id (every UPDATE filters by tenant_id): the same
        // answer for a row of another company as for one that never existed
        if (response.success && response.affectedRows === 0) {
            return {
                success: false,
                message: "notFound"
            };
        }

        if (!response.success) {
            // code lets the caller tell cases apart (e.g. ER_DUP_ENTRY); the text stays in the log
            return {
                success: false,
                message: queryErrorMessage,
                code: response.code
            };
        }

        return {
            success: true
        };
    } catch (error) {
        // The details go to the log only; the client gets the generic key
        console.error(error);

        return {
            success: false,
            message: queryErrorMessage
        };
    }
};

export const getConfig = async ({
    database,
    tenantId,
    fields,
    mapper
}: GetConfigIF): Promise<{
    success: boolean;
    data?: EmailConfigResult;
    message?: string;
}> => {
    const config: EmailConfigResult = {};

    let sql = `
        SELECT name, value, long_value AS longValue
        FROM config
        WHERE tenant_id = ?
    `;

    if (fields && fields.length) {
        sql += ` AND name IN (${fields.map(() => "?").join(", ")});`;
    }

    const { success, data } = await query<EmailConfigIF>({
        database,
        sql,
        params: [tenantId, ...(fields ?? [])],
        logger: "Get settings for email"
    });

    if (!success) {
        return {
            success: false,
            message: "get.config"
        };
    }

    data?.forEach(({ name, value, longValue }) => {
        // The rows come back in the database's order (by name, since the unique key on name), not
        // in the order of `fields`, so a name is renamed by its place in `fields`
        if (mapper && mapper.length && fields) {
            name = mapper[fields.indexOf(name)] ?? name;
        }

        if (allowedEmailKeys.includes(name as AllowedEmailKey)) {
            config[name as AllowedEmailKey] = longValue || value;
        }
    });

    return {
        success: true,
        data: config
    };
};

export const replaceVariables = ({ content, replacements }: ReplaceVariablesIF) => {
    if (!content) {
        return "";
    }

    let result = content;

    for (const [key, value] of Object.entries(replacements)) {
        result = result.replaceAll(key, value);
    }

    return result;
};

export const email = async ({
    database,
    tenantId,
    email,
    config,
    attachments,
    replace
}: EmailIF) => {
    // The company's own mail server and sender, or the install's default when it has none
    const emailConfig = await companyMailServer(database, tenantId);

    if (emailConfig.refused) {
        console.error("The company's mail server is not allowed (helpers/mailHost.ts)");

        return {
            success: false,
            message: emailConfig.refused
        };
    }

    if (!emailConfig.password || !email || !config) {
        console.error("Missing some info to send email");

        return {
            success: false,
            message: "missingInfo"
        };
    }

    let { text, html } = config;

    if (replace) {
        text = replaceVariables({ content: String(text), replacements: replace });
        html = replaceVariables({ content: String(html), replacements: replace });
    }

    // The mail server login only goes over TLS (see helpers/mailTransport.ts)
    const transporter = nodemailer.createTransport(
        mailTransportOptions(
            emailConfig,
            process.env.EMAIL_REQUIRE_TLS,
            emailConfig.connectTo
        ) as TransportOptions
    );

    try {
        const mailOptions = {
            from: mailSender(emailConfig.from, emailConfig.username),
            to: `${email}`,
            subject: `${config.subject}`,
            text: `${text}`,
            html: `${html}`,
            attachments
        };

        return await transporter
            .sendMail(mailOptions)
            .then(() => {
                return {
                    success: true
                };
            })
            .catch((error) => {
                console.log("Error while sending email:", error);

                return {
                    success: false,
                    message: "email.transporter"
                };
            });
    } catch (error) {
        console.error("Error sending email:", error);

        return {
            success: false,
            message: "email.forgot"
        };
    }
};

/**
 * Clears a user's avatar. `userId` overrides the id from the request (used by the profile
 * route so a user can only ever clear their own); the admin user route leaves it unset.
 */
export const deleteImage = async (request: Request, userId?: number | string) => {
    const {
        database,
        params: { id: paramId }
    } = request;
    // Express 5 leaves req.body undefined when a request has no body, as the web app's DELETE
    // requests do, so it must not be destructured
    const id = userId ?? request.body?.id ?? paramId;
    // Only a person of the caller's company: another company's id is "no such user"
    const tenantId = tenantOf(request);

    const { success: getAvatarSuccess, data } = await query<UserIF>({
        database,
        sql: `SELECT avatar
              FROM users
              WHERE tenant_id = ?
                AND id = ?;`,
        params: [tenantId, String(id)],
        logger: "Get avatar filename"
    });
    const user = data?.[0];

    // A failed query, or no such user
    if (!getAvatarSuccess || !user) {
        return {
            success: false,
            message: "get.avatar"
        };
    }

    const filename = user.avatar;

    if (filename) {
        deleteImageFile(filename);
    }

    const { success: updateAvatarSuccess } = await query({
        database,
        sql: `UPDATE users
              SET avatar= ''
              WHERE tenant_id = ?
                AND id = ?;`,
        params: [tenantId, String(id)],
        logger: "Set empty avatar"
    });

    if (!updateAvatarSuccess) {
        return {
            success: false,
            message: "put.avatar"
        };
    }

    return {
        success: true
    };
};
