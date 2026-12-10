import type {
  CustomizationSelection,
  MenuCustomizationGroup,
} from '../types/catalog';

interface MenuCustomizationSelectorProps {
  groups: MenuCustomizationGroup[];
  selections: CustomizationSelection[];
  onChange: (selections: CustomizationSelection[]) => void;
}

export function MenuCustomizationSelector({
  groups,
  selections,
  onChange,
}: MenuCustomizationSelectorProps) {
  if (groups.length === 0) {
    return null;
  }

  function toggleOption(group: MenuCustomizationGroup, optionId: string) {
    const current =
      selections.find((selection) => selection.groupId === group.id)
        ?.optionIds ?? [];
    const isSelected = current.includes(optionId);
    if (!isSelected && current.length >= group.maxSelections) {
      return;
    }

    const optionIds = isSelected
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    const next = selections.filter(
      (selection) => selection.groupId !== group.id,
    );
    if (optionIds.length > 0) {
      next.push({ groupId: group.id, optionIds });
    }
    onChange(next);
  }

  return (
    <div className="customization-list">
      {groups.map((group) => {
        const selectedIds =
          selections.find((selection) => selection.groupId === group.id)
            ?.optionIds ?? [];
        return (
          <fieldset className="customization-group" key={group.id}>
            <legend>
              <span>{group.name}</span>
              <small>
                Choose {group.minSelections === group.maxSelections
                  ? group.minSelections
                  : `${group.minSelections}–${group.maxSelections}`}
              </small>
            </legend>
            {group.options.map((option) => {
              const checked = selectedIds.includes(option.id);
              const atLimit =
                !checked && selectedIds.length >= group.maxSelections;
              return (
                <label
                  className={`customization-option${option.isAvailable ? '' : ' customization-option-unavailable'}`}
                  key={option.id}
                >
                  <input
                    checked={checked}
                    disabled={!option.isAvailable || atLimit}
                    onChange={() => toggleOption(group, option.id)}
                    type="checkbox"
                  />
                  <span>{option.name}</span>
                  <small>
                    {!option.isAvailable
                      ? 'Unavailable'
                      : option.price === '0.00' || option.price === '0'
                        ? 'Included'
                        : `+ PKR ${option.price}`}
                  </small>
                </label>
              );
            })}
          </fieldset>
        );
      })}
    </div>
  );
}
