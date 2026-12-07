// SPDX-License-Identifier: Apache-2.0

/**
 * Branded identifiers. They are plain strings at runtime, so snapshots stay
 * structured-clone friendly, but the type system keeps them apart.
 */
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type InputId = Brand<string, "InputId">;
export type FragmentId = Brand<string, "FragmentId">;
export type SequenceId = Brand<string, "SequenceId">;
export type ObjectId = Brand<string, "ObjectId">;
export type PlaceholderId = Brand<string, "PlaceholderId">;
export type ComparisonId = Brand<string, "ComparisonId">;
