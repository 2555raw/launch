import type { ReactNode } from "react";

type Props = {
  id?: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  centered?: boolean;
  children: ReactNode;
};

/** Section shell matching the existing landing sections: eyebrow, title, lead, optional action. */
export default function Section({ id, eyebrow, title, lead, action, centered, children }: Props) {
  return (
    <div
      id={id}
      className="w-[95vw] max-w-[1440px] md:w-[90vw] 2xl:w-[85vw] 2xl:max-w-[1800px] col-start-2 flex scroll-mt-24 flex-col pad-section"
    >
      <div className={`k-head${centered ? " k-head--center" : ""}`}>
        <div>
          <span className="text-label font-medium tracking-[0.08em] text-muted-foreground uppercase">{eyebrow}</span>
          <h2 className="mt-3 text-h2 font-normal">{title}</h2>
          {lead && <p className="mt-4 max-w-2xl text-lead text-muted-foreground">{lead}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
