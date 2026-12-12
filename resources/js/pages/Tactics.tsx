import { usePage } from "@inertiajs/react";
import { useState } from "react";
import Study, { type Exercise } from "../court/Study";
import type { Shared } from "../types";

export default function Tactics() {
    const { challenges } = usePage<Shared & { challenges: Exercise[] }>().props;
    const [index, setIndex] = useState(0);
    return (
        <Study
            key={index}
            index={index}
            total={challenges.length}
            lesson={challenges[index]}
            go={setIndex}
        />
    );
}
