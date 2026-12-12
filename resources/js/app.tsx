import "../css/app.css";
import "@fontsource-variable/inter";
import "@fontsource/cinzel/500.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/alegreya/latin-800.css";
import "@fontsource-variable/nunito";
import "../css/realm.css";
import { createInertiaApp } from "@inertiajs/react";
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { QueueLayout } from "./court/Queue";
import PageRecoveryBoundary from "./components/PageRecoveryBoundary";
import ReleaseNotice from "./components/ReleaseNotice";
const pages = import.meta.glob("./pages/*.tsx");
createInertiaApp({
    title: (title) => (title ? `${title} · Wondrous` : "Wondrous"),
    resolve: (name) =>
        pages[`./pages/${name}.tsx`]().then((module: any) => {
            const page = module.default;
            page.layout ??= (content: ReactNode) => <QueueLayout>{content}</QueueLayout>;
            return page;
        }),
    setup({ el, App, props }) {
        createRoot(el).render(
            <>
                <PageRecoveryBoundary>
                    <App {...props} />
                </PageRecoveryBoundary>
                <ReleaseNotice
                    initialVersion={String(
                        props.initialPage.props.release ?? "development",
                    )}
                />
            </>,
        );
    },
    progress: { color: "#d3b278" },
});
