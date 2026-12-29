'use client';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useSaved } from './saved';

/** Saves a page to the visitor's device (localStorage). Listed on /saved. */
export function SaveButton({ href, title, kind, className = 'btn btn-light' }: { href: string; title: string; kind: string; className?: string }) {
  const { items, toggle } = useSaved();
  const saved = items.some((x) => x.href === href);
  return (
    <button type="button" className={className} aria-pressed={saved} onClick={() => toggle({ href, title, kind })}>
      {saved ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}
      {saved ? 'Saved on this device' : 'Save'}
    </button>
  );
}
