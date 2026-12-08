import type { Ref } from 'react';

export interface ToggleIF {
    items: string[];
    onChange: (item: string) => void;
    initial: string;
}

export interface SelectIF {
    options?: SelectOptionIF[];
    initial?: SelectOptionIF | null;
    // Search these in the API as the user types instead of choosing from `options`
    search?: 'customers' | 'products';
}

// TODO partly duplicates, should merge
export interface FieldIF {
    ref?: Ref<HTMLInputElement>;
    parent: string;
    name: string;
    value?: FieldValue;
    onChange?: ({ name, value }: EntityOnChangeIF) => void;
    type?: string;
    placeholder?: string;
    // Password fields default to "new-password"
    autoComplete?: string;
    callback?: () => void;
    callbackParam?: number;
    error?: string | null;
    resource?: string;
    toggle?: ToggleIF;
    select?: SelectIF;
    invalidators?: string[][];
    // An image placed in a circle before it is uploaded (the avatar)
    crop?: boolean;
}

export interface InputFieldsIF {
    name: string;
    type?: string;
    toggle?: ToggleIF;
    select?: SelectIF;
    onChange?: ({ name, value }: EntityOnChangeIF) => void;
    resource?: string;
    callbackParam?: number;
    invalidators?: string[][];
}

export interface FormHandleIF {
    submitSave: () => void;
}

export interface FormRefIF {
    ref?: Ref<FormHandleIF>;
}
