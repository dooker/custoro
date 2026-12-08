import { useNavigate, useSearchParams } from 'react-router';
import {
    filterParam,
    searchParam,
    searchTarget,
    withListParams,
} from '../components/_shared/List/listLogic';

/**
 * What a list keeps in its address besides the page: the search word (?q=) and a filter
 * (?type=). They survive paging, back and forward, reload and delete, and a link shows the same
 * list. A new word starts on page
 * 1 (the rules are in listLogic.ts). The rows a page are not in the address: they follow the
 * screen (useFitRows).
 */
export const useListParams = (pageHref: (page: number) => string) => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const keyword = searchParams.get(searchParam) ?? '';
    const filter = searchParams.get(filterParam) ?? '';

    return {
        keyword,
        // Typing replaces the history entry (one per search, not one per letter)
        setKeyword: (next: string) => {
            const target = searchTarget(next, keyword, pageHref(1), filter);

            if (target) {
                navigate(target, { replace: true });
            }
        },
        filter,
        // Another filter is another list: its page 1, a step Back undoes
        setFilter: (next: string) => {
            if (next !== filter) {
                navigate(withListParams(pageHref(1), keyword, next));
            }
        },
        withParams: (href: string) => withListParams(href, keyword, filter),
    };
};
