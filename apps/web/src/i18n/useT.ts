// SPDX-License-Identifier: Apache-2.0
import { useCallback } from "react";
import { usePreferences } from "../state/preferences.ts";
import { translate, type MessageParams } from "./i18n.ts";
import type { MessageKey } from "./messages.en.ts";

/** Translation function for the current locale. */
export function useT(): (key: MessageKey, params?: MessageParams) => string {
  const locale = usePreferences((state) => state.locale);
  return useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
}
