import { ArrowUpIcon } from "@heroicons/react/20/solid";
import { useState } from "react";
import type { Facing, Unit } from "../types";
import { Figurine } from "./Art";
import { facing, viewFacing } from "./turn";

const screenNames = { north: "up", east: "right", south: "down", west: "left" };
const arrowKeys: Record<string, Facing> = {
    ArrowUp: "north",
    ArrowRight: "east",
    ArrowDown: "south",
    ArrowLeft: "west",
};

type Props = {
    piece: Unit;
    flipped: boolean;
    disabled: boolean;
    onChoose: (direction: Facing) => void;
} & ({ variant: "finish"; onPreview: (direction?: Facing) => void } | { variant?: "compass" });

// Keep the compass available mid-turn. Once commands are spent, the same
// choices fit in their place even at a corner or surrounded by enemies.
export default function FacingChoices(props: Props) {
    const { piece, flipped, disabled, onChoose } = props;
    const finish = props.variant === "finish";
    const [look, setLook] = useState<Facing>();
    const preview = finish ? props.onPreview : setLook;
    const order: readonly Facing[] = finish ? ["west", "north", "south", "east"] : facing;
    return (
        <div
            className={finish ? "action-slots guard-choices" : "face-controls"}
            role="group"
            aria-label={finish ? "Face and finish" : "Facing"}
            onKeyDown={(event) => {
                const screen = arrowKeys[event.key];
                if (!screen || event.metaKey || event.ctrlKey || event.altKey) return;
                event.preventDefault();
                event.currentTarget.querySelectorAll("button")[order.indexOf(screen)]?.focus();
            }}
        >
            {finish && <strong>Face &amp; finish</strong>}
            {order.map((screen) => {
                const direction = viewFacing(screen, flipped);
                const angle = facing.indexOf(screen);
                const current = direction === piece.facing;
                return (
                    <button
                        type="button"
                        key={screen}
                        disabled={disabled}
                        className={finish ? "guard-choice" : "face-" + angle}
                        aria-current={current ? "true" : undefined}
                        aria-label={
                            `Face ${screenNames[screen]} (${direction})` + (finish ? " and end turn" : "")
                        }
                        onPointerEnter={(e) => {
                            if (e.pointerType !== "touch" && !disabled) preview(direction);
                        }}
                        onPointerLeave={() => preview(undefined)}
                        onFocus={(e) => {
                            if (e.currentTarget.matches(":focus-visible")) preview(direction);
                        }}
                        onBlur={() => preview(undefined)}
                        onClick={() => onChoose(direction)}
                    >
                        {finish && <Figurine characterId={piece.character_id} direction={screen} />}
                        <ArrowUpIcon style={{ transform: "rotate(" + angle * 90 + "deg)" }} />
                        {!finish && direction}
                    </button>
                );
            })}
            {!finish && (
                <Figurine
                    characterId={piece.character_id}
                    direction={viewFacing(look ?? piece.facing, flipped)}
                />
            )}
        </div>
    );
}
