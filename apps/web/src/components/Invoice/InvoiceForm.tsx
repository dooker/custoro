import { useImperativeHandle, useRef, useState } from 'react';
import { isForeignVatNumber } from '../../utils/foreignVatNumber';
import type { EntityOnChangeIF, InvoiceIF, MutateIF, ProductIF } from '../../types';
import { useNavigate } from 'react-router';
import { debounceTimer, endpoint, PATHS, RESOURCE } from '../../variables';
import { useDebounce } from '../../hooks/useDebounce';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { handleError } from '../../shared/helpers';
import { usePickedItem } from '../../hooks/usePickedItem';
import { invoiceReceiver, paidCopy } from '../../utils/billedCustomer';
import Loader from '../_shared/Loader/Loader';
import Details from './Details';
import Items from './Items';
import { Actions } from './Actions';
import Total from './Total';
import type { AxiosResponse } from 'axios';
import { Axios } from '../../Axios';
import { useNotificationHandler } from '../../hooks/useNotificationHandler';
import { useConfirmationHandler } from '../../hooks/useConfirmationHandler';
import type { CustomerIF } from '../../types/customer';
import styles from './InvoiceForm.module.sass';
import type { FormRefIF } from '../../types/form';
import { useListReturn } from '../../hooks/useListReturn';

interface InvoiceFormIF extends FormRefIF {
    initialInvoice: InvoiceIF | null;
    isNew: boolean;
    type: string;
}

type TypedInvoiceIF = Partial<InvoiceIF> & {
    type?: string;
    add?: {
        invoiceId: number;
        customerId: number;
        items: {
            productId: number;
            quantity: number;
        }[];
    };
    delete?: number;
    update?: EntityOnChangeIF;
    paid?: boolean;
};

export const InvoiceForm = ({ initialInvoice, isNew, type, ref }: InvoiceFormIF) => {
    const [draft, setDraft] = useState<InvoiceIF>(() => {
        if (isNew || !initialInvoice) {
            return {} as InvoiceIF;
        }
        return initialInvoice;
    });
    const { items, locked, customerId } = draft;
    const isLocked = locked === 1;
    const navigate = useNavigate();
    const { keep } = useListReturn(PATHS.INVOICES);
    const queryClient = useQueryClient();
    const addString = 'add';
    const updateString = 'update';
    const notification = useNotificationHandler();
    const confirmation = useConfirmationHandler();

    // A paid invoice shows the server's copy of its customer as billed. Until it has one (just
    // after "Mark as paid", before the invoice is read again) and on an open invoice, the customer
    // as it is now is read, for the picker, the name and the VAT number.
    const copy = paidCopy(isLocked, initialInvoice);
    const {
        item: customer,
        isLoading,
        isPending: isCustomerPending,
    } = usePickedItem<CustomerIF>(RESOURCE.CUSTOMER, copy ? null : customerId);
    const receiver = invoiceReceiver(copy, customer);
    const noVat = isForeignVatNumber(receiver.vatNumber);

    const invalidator = async () => {
        await queryClient.invalidateQueries({ queryKey: [type, String(draft.id)] });
        // Every page of the invoice lists (the old key, with the page, never matched a list)
        await queryClient.invalidateQueries({ queryKey: [RESOURCE.INVOICES] });
    };

    const { mutateAsync: saveAsync } = useMutation<AxiosResponse, Error, MutateIF<TypedInvoiceIF>>({
        mutationFn: ({ data }) => {
            const { type, ...payload } = data;

            if (type === addString) {
                return Axios.put(`${endpoint}${PATHS.INVOICE}0/`, payload.add);
            } else if (type === updateString) {
                return Axios.put(
                    `${endpoint}${PATHS.INVOICE}${draft.id}/${payload.update?.name}/`,
                    payload.update
                );
            } else if (payload.paid) {
                return Axios.put(`${endpoint}${PATHS.INVOICE}paid/${draft.id}/`);
            } else {
                // general invoice save goes without ID, it is inside payload
                const path = `${endpoint}${PATHS.INVOICE}`;

                return isNew ? Axios.post(path, payload) : Axios.put(path, payload);
            }
        },
        onSuccess: async (response, variables) => {
            const { lastId, success, message } = response.data;

            if (!success) {
                saveFailedRef.current = true;
            }

            await notification({ success, message, invalidator, show: variables.show });

            if (isNew) {
                navigate(keep(`${PATHS.INVOICE}1/${lastId}/`));
            }
        },
        onError: (err: Error) => {
            saveFailedRef.current = true;
            handleError(err.message);
        },
    });

    // The saves still on their way, and whether one was refused, so "Make invoice" copies the
    // offer as it was last typed (Copilot review of PR 80)
    const savingRef = useRef(new Set<Promise<unknown>>());
    const saveFailedRef = useRef(false);
    const doSave = (variables: MutateIF<TypedInvoiceIF>) => {
        // The error is shown by onError; the promise only says when the save is done
        const save = saveAsync(variables).catch(() => undefined);

        savingRef.current.add(save);
        void save.finally(() => savingRef.current.delete(save));
    };

    useImperativeHandle(ref, () => ({
        submitSave() {
            doSave({ data: draft, show: true });
        },
    }));

    const markAsPaid = () => {
        // set locked in invoices - remove rows from worksheets where invoice ID matches
        confirmation({
            show: true,
            title: 'paid.title',
            text: 'paid.text',
            callback: () => updateDraft({ locked: 1 }),
            Icon: 'paid',
            showResource: false,
        });
    };

    // An accepted offer: a new invoice with the next number and today's date from its lines; the
    // offer stays as it is and links to it (issue 59). It cannot be undone (invoices are never
    // deleted), so it asks first.
    const { mutate: convertOffer, isPending: makingInvoice } = useMutation<AxiosResponse, Error>({
        mutationFn: () => Axios.post(`${endpoint}${PATHS.INVOICE}from-offer/${draft.id}/`),
        onSuccess: async (response) => {
            const { success, message, lastId } = response.data;

            await notification({
                success,
                message: success ? 'offerInvoiced' : message,
                show: true,
                invalidator: async () => {
                    await invalidator();
                    await queryClient.invalidateQueries({ queryKey: ['stats'] });
                },
            });

            if (success && lastId) {
                navigate(keep(`${PATHS.INVOICE}1/${lastId}/`));
            }
        },
        onError: (err: Error) => handleError(err.message),
    });

    // What was just typed is saved first, and the offer cannot be changed until it is made into
    // an invoice; a refused save stops it (its message is already shown)
    const [converting, setConverting] = useState(false);
    const makeInvoice = () => {
        saveFailedRef.current = false;
        debouncedAutoSave.flush();
        confirmation({
            show: true,
            title: 'offerInvoice.title',
            text: 'offerInvoice.text',
            callback: async () => {
                setConverting(true);
                await Promise.all([...savingRef.current]);

                if (saveFailedRef.current) {
                    setConverting(false);
                    return;
                }

                convertOffer(undefined, { onSettled: () => setConverting(false) });
            },
            Icon: 'paid',
            showResource: false,
        });
    };

    const debouncedAutoSave = useDebounce<[TypedInvoiceIF]>((data) => {
        if (!isNew && (data.id || type)) {
            doSave({ data });
        }
    }, debounceTimer);

    const updateDraft = (patch: Partial<InvoiceIF>) => {
        const updated = {
            ...draft,
            ...patch,
        };

        setDraft(updated);

        debouncedAutoSave({
            ...updated,
            ...(Object.keys(patch)[0] === 'locked' ? { paid: true } : {}),
        });
    };

    // add new item to invoice
    const onItemAdd = (product: ProductIF) => {
        const params = {
            invoiceId: draft.id,
            customerId: draft.customerId,
            items: [
                {
                    productId: product.id,
                    quantity: 0,
                },
            ],
        };

        doSave({ data: { add: params, type: addString } });
    };

    if (isLoading) return <Loader />;

    return (
        <div>
            <Details
                draft={draft}
                readOnly={converting}
                onChange={({ name, value }) => updateDraft({ [name]: value } as Partial<InvoiceIF>)}
                customer={customer}
                receiverName={receiver.name}
                // While a newly chosen customer loads, its VAT number is not known yet
                noVat={!isCustomerPending && noVat}
            />

            <div className={styles.itemsScroll}>
                <table className={`${styles.invoiceItems} general-table`}>
                    <Items
                        draft={initialInvoice}
                        readOnly={converting}
                        onAdd={onItemAdd}
                        onChange={({ name, value }) =>
                            debouncedAutoSave({ update: { name, value }, type: updateString })
                        }
                    />

                    {/* The totals wait for a newly chosen customer: VAT depends on its VAT number */}
                    {items && !isCustomerPending && <Total draft={initialInvoice} noVat={noVat} />}
                </table>
            </div>

            <Actions
                markAsPaid={markAsPaid}
                makeInvoice={makeInvoice}
                makingInvoice={makingInvoice || converting}
                draft={initialInvoice}
            />
        </div>
    );
};
