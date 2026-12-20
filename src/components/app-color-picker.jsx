import { Check } from 'lucide-react';
import { colorFamilies } from '../lib/app-colors';

export default function AppColorPicker({ value, onChange }) {
    return (
        <fieldset className="min-w-0 app-color-picker">
            <legend className="w-full pt-[15px] border-t border-t-line text-[14px]">
                App color <span>· {value}</span>
            </legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,110px),1fr))] gap-x-4 gap-y-3 mt-3">
                {Object.entries(colorFamilies).map(([family, shades]) => (
                    <div key={family}>
                        <div className="text-muted text-[12px] font-semibold">{family}</div>
                        <div className="flex gap-0.5">
                            {Object.entries(shades).map(([name, color]) => (
                                <label
                                    key={name}
                                    title={name}
                                    className="relative grid place-items-center w-8.5 h-9.5 color-choice"
                                >
                                    <input
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        type="radio"
                                        name="app-color"
                                        aria-label={family + ', ' + name}
                                        value={name}
                                        checked={value === name}
                                        onChange={() => onChange(name)}
                                    />
                                    <span
                                        className="grid place-items-center w-6 h-6 rounded-full"
                                        style={{ backgroundColor: color }}
                                    >
                                        {value === name && <Check size={14} aria-hidden="true" />}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </fieldset>
    );
}
