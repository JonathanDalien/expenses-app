import { useState, type ComponentProps } from "react";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "../../shared/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../shared/ui/popover";
import { cn } from "../../shared/lib/cn";
import { filterCategories } from "./filterCategories";

export type ComboboxOption = { value: string; label: string };

type Props = Omit<
  ComponentProps<"button">,
  "value" | "onChange" | "role" | "type"
> & {
  categories: readonly { id: number; name: string }[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  topOptions?: readonly ComboboxOption[];
  bottomOptions?: readonly ComboboxOption[];
};

export function CategoryCombobox({
  categories,
  value,
  onChange,
  placeholder = "Bitte wählen",
  topOptions = [],
  bottomOptions = [],
  className,
  onKeyDown,
  ...buttonProps
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const all: ComboboxOption[] = [
    ...topOptions,
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
    ...bottomOptions,
  ];
  const selected = all.find((option) => option.value === value);
  const matches = filterCategories(categories, search);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setSearch("");
  }

  function choose(next: string) {
    onChange(next);
    changeOpen(false);
  }

  function renderFixed(options: readonly ComboboxOption[]) {
    return options.map((option) => (
      <CommandItem
        key={option.value}
        value={option.value}
        onSelect={() => choose(option.value)}
      >
        {option.label}
      </CommandItem>
    ));
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-left text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            !selected && "text-muted-foreground",
            className,
          )}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (
              ["ArrowDown", "Enter", " "].includes(event.key) &&
              !event.defaultPrevented
            ) {
              event.preventDefault();
              changeOpen(true);
            }
          }}
          {...buttonProps}
        >
          {selected ? selected.label : placeholder}
        </button>
      </PopoverTrigger>
      <PopoverContent>
        <Command shouldFilter={false} label="Kategorie suchen">
          <CommandInput
            placeholder="Kategorie suchen"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {topOptions.length > 0 && (
              <>
                <CommandGroup>{renderFixed(topOptions)}</CommandGroup>
                <CommandSeparator />
              </>
            )}
            <CommandGroup>
              {matches.map((category) => (
                <CommandItem
                  key={category.id}
                  value={String(category.id)}
                  onSelect={() => choose(String(category.id))}
                >
                  {category.name}
                </CommandItem>
              ))}
              {matches.length === 0 && (
                <p className="py-4 text-center text-sm">
                  Keine Kategorie gefunden.
                </p>
              )}
            </CommandGroup>
            {bottomOptions.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>{renderFixed(bottomOptions)}</CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
