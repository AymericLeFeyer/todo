import { slugifyTag } from '@todo/core';
import { Hash, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTags } from '@/application/tag/tag-queries';
import { Chip, ChipRow } from '@/presentation/components/kit/chip';
import { FloatingPop } from '@/presentation/components/kit/floating';

export interface TagPickerProps {
  /** Slugs sélectionnés. */
  value: string[];
  onChange: (value: string[]) => void;
}

/**
 * Rangée de tags : les tags existants sont proposés directement, et un tag
 * inconnu se crée à la volée depuis la même zone de recherche. C’est aussi ce
 * que fait le parseur quand on tape `#aylabs` dans le titre.
 */
export function TagPicker({ value, onChange }: TagPickerProps) {
  const { data: tags } = useTags();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const anchor = useRef<HTMLButtonElement>(null);

  const selected = new Set(value);
  const toggle = (slug: string) =>
    onChange(selected.has(slug) ? value.filter((item) => item !== slug) : [...value, slug]);

  const known = tags ?? [];
  const filtered = search
    ? known.filter((tag) => tag.slug.includes(slugifyTag(search)))
    : known.slice(0, 12);

  // Tags issus du texte (`#truc`) mais pas encore créés côté serveur.
  const pending = value.filter((slug) => !known.some((tag) => tag.slug === slug));
  const searchSlug = slugifyTag(search);
  const canCreate = searchSlug.length > 0 && !known.some((tag) => tag.slug === searchSlug);

  return (
    <ChipRow>
      <Chip ref={anchor} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Hash />
        Tags
      </Chip>
      <FloatingPop anchor={anchor} open={open} onClose={() => setOpen(false)} title="Tags">
        <input
          autoFocus
          placeholder="Rechercher ou créer…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            // Entrée : coche le premier tag trouvé, ou crée celui qui est tapé.
            if (event.key !== 'Enter') return;
            event.preventDefault();
            const first = filtered[0];
            if (canCreate) toggle(searchSlug);
            else if (first) toggle(first.slug);
            setSearch('');
          }}
          className="mb-2.5 h-9 w-full"
        />
        <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
          {filtered.map((tag) => (
            <Chip
              key={tag.id}
              active={selected.has(tag.slug)}
              accent={tag.color}
              onClick={() => toggle(tag.slug)}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: tag.color }}
                aria-hidden
              />
              {tag.name}
              <span className="num text-[11px] opacity-60">{tag.openTasks || ''}</span>
            </Chip>
          ))}
          {canCreate && (
            <Chip
              onClick={() => {
                toggle(searchSlug);
                setSearch('');
                setOpen(false);
              }}
            >
              <Plus />
              Créer « {search.trim()} »
            </Chip>
          )}
          {filtered.length === 0 && !canCreate && (
            <p className="px-1 py-2 text-sm text-muted">Aucun tag</p>
          )}
        </div>
      </FloatingPop>

      {value.map((slug) => {
        const tag = known.find((item) => item.slug === slug);
        return (
          <Chip
            key={slug}
            active
            accent={tag?.color}
            onClick={() => toggle(slug)}
            title="Retirer ce tag"
          >
            {tag?.name ?? slug}
            {pending.includes(slug) && <span className="text-[11px] opacity-60">nouveau</span>}
          </Chip>
        );
      })}
    </ChipRow>
  );
}
