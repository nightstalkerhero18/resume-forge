import { ContactLine, ResumeFrame, type TemplateProps } from "@/templates/shared/frame";

/** Executive — header band in the header color, serif-friendly, double-rule headings. */
const css = `
.rf-t-executive .rf-header{background:var(--rf-header);color:#fff;padding:14pt 16pt;border-radius:2pt;}
.rf-t-executive .rf-name{color:#fff;letter-spacing:.02em;}
/* Header hierarchy, all in the resume font: name, then the title (italic, larger, full white: what the
   reader decides on), then a quieter contact line (softer white + tracking: small text on a dark band
   reads heavier than it is). Regular italic only: a bolder italic may not be loaded (faux bold). */
.rf-t-executive .rf-title{color:#fff;font-style:italic;font-size:calc(var(--rf-size) * 1.3);letter-spacing:.01em;margin-top:3pt;}
.rf-t-executive .rf-contact{color:rgba(255,255,255,.78);font-size:calc(var(--rf-small) * .95);letter-spacing:.02em;margin-top:6pt;}
.rf-t-executive .rf-h2{color:var(--rf-accent);text-transform:uppercase;letter-spacing:.12em;border-top:1px solid var(--rf-divider);border-bottom:1px solid var(--rf-divider);padding:2.5pt 0;}
.rf-t-executive .rf-role{font-size:calc(var(--rf-size) * 1.05);}
.rf-t-executive .rf-org{font-style:italic;font-weight:400;}
.rf-t-executive .rf-p{text-align:justify;}
`;

export default function ExecutiveTemplate({ data, format }: TemplateProps) {
  const h = data.header;
  return (
    <ResumeFrame
      data={data}
      format={format}
      templateClass="rf-t-executive"
      css={css}
      options={{ skills: "inline", showTech: false }}
      header={
        <>
          <h1 className="rf-name">{h.name || "Your Name"}</h1>
          {h.professional_title && <div className="rf-title">{h.professional_title}</div>}
          <ContactLine header={h} />
        </>
      }
    />
  );
}
