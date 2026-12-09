"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, GitBranch, LockKeyhole, Menu, MessageSquare, Minus, Pause, Play, Plus, ShieldCheck, X } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { faqs, launch } from "@/lib/content";

gsap.registerPlugin(ScrollTrigger);

const InteractionReady = createContext(false);

// Server-rendered links work immediately. Interactive controls become enabled
// once React has attached their handlers, so early clicks cannot be lost.
function InteractiveButton(props: ComponentPropsWithRef<"button">) {
  const ready = useContext(InteractionReady);
  return <button {...props} disabled={!ready || props.disabled} />;
}

function Brand({ footer = false }: { footer?: boolean }) {
  return <a className={`brand ${footer ? "brand-footer" : ""}`} href="#inicio" aria-label="NeloreHub, início">
    <Image className="brand-image" src={footer ? "/brand/logo-principal.png" : "/brand/logo-horizontal.png"} width={footer ? 480 : 960} height={footer ? 688 : 367} alt="NeloreHub — O banco visual da raça" sizes={footer ? "124px" : "(max-width: 760px) 176px, 208px"} preload={!footer} />
  </a>;
}

function Countdown() {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, new Date(launch.date).getTime() - Date.now()));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);
  const seconds = remaining === null ? null : Math.floor(remaining / 1000);
  const values = seconds === null ? [null, null, null, null] : [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  return <div className="countdown-block">
    <span className="countdown-caption">{remaining === 0 ? "O pré-lançamento chegou" : "Contagem para o pré-lançamento"}</span>
    <div className="countdown" role="timer" aria-label="Tempo até 20 de novembro de 2026, horário de Brasília">
      {values.map((value, i) => <div className="countdown-unit" key={i}><span>{value === null ? "—" : String(value).padStart(2, "0")}</span><small>{["dias", "horas", "min", "seg"][i]}</small></div>)}
    </div>
  </div>;
}

const featureTabs = [
  { title: "Genealogia", description: "A origem faz parte da escolha", body: "Do exemplar aos trisavós. Explore quatro gerações conectadas e enxergue a história por trás de cada linhagem.", detail: "Karvadi, Golias, Taj Mahal, Lemgruber e outras linhagens do Nelore", number: "01" },
  { title: "Ficha e biometria", description: "A ficha do animal, por inteiro", body: "Consulte a identificação, as medidas zootécnicas, os comentários técnicos e o histórico do animal. Informação organizada para conhecer cada exemplar.", detail: "Identificação, biometria e histórico em uma única consulta", number: "02" },
  { title: "Acervo protegido", description: "O registro merece respeito", body: "Fotografias com marca d’água e identificação do acervo. Uma experiência que valoriza a procedência e o trabalho dos criatórios.", detail: "Proteção e procedência para o patrimônio visual da raça", number: "03" },
  { title: "Quiz Nelore", description: "Conhecimento também se seleciona", body: "Teste seu olhar para os exemplares e a sua memória sobre genealogia. Aprenda com os desafios e acompanhe o ranking nacional.", detail: "Identificação visual, genealogia e desafios para aprender", number: "04" },
] as const;

const generations = ["Exemplar", "Pais", "Avós", "Bisavós", "Trisavós"];

function GenealogyPreview() {
  const [depth, setDepth] = useState(3);
  return <div className="genealogy-demo">
    <div className="preview-heading"><div><small>Acervo genético</small><h4>A história de uma seleção</h4></div><GitBranch aria-hidden="true" /></div>
    <div className="tree-scroll" role="region" aria-label="Demonstração interativa de gerações genealógicas" tabIndex={0}>
      <div className="family-tree" style={{ "--depth": depth } as React.CSSProperties}>
        {generations.slice(0, depth + 1).map((generation, col) => <div className={`tree-column tree-column-${col}`} key={generation}>
          <span className="generation-label">{generation}</span>
          <div className="tree-nodes">
            {Array.from({ length: Math.min(2 ** col, 8) }, (_, row) => <div className={`tree-node ${col === 0 ? "tree-root" : ""}`} key={row}>
              {col === 0 ? <><GitBranch aria-hidden="true" /><span>Nelore PO<small>Exemplar</small></span></> : <><i aria-hidden="true" /><span>{col === 1 ? ["Pai", "Mãe"][row] : col === 2 ? ["Avô paterno", "Avó paterna", "Avô materno", "Avó materna"][row] : `${col === 3 ? "Bisavô" : "Trisavô"} ${row + 1}`}</span></>}
            </div>)}
          </div>
        </div>)}
      </div>
    </div>
    <div className="tree-controls"><span>Explore as gerações</span><div role="group" aria-label="Número de gerações">{[1, 2, 3, 4].map(n => <InteractiveButton key={n} type="button" aria-pressed={depth === n} onClick={() => setDepth(n)}>{n}</InteractiveButton>)}</div></div>
    <p className="demo-note">Estrutura ilustrativa da genealogia · no app, cada registro conta uma história</p>
  </div>;
}

function BiometryPreview() {
  return <div className="biometry-demo">
    <div className="preview-heading"><div><small>Ficha técnica</small><h4>Da medida à informação</h4></div><span className="technical-tag">Nelore PO</span></div>
    <div className="measurements">{[["Altura anterior", "cm"], ["Comprimento corporal", "cm"], ["Perímetro torácico", "cm"], ["Circunferência escrotal", "cm"], ["Peso registrado", "kg"]].map(([name, unit], i) => <div key={name}><span className="measurement-id">0{i + 1}</span><span>{name}</span><span className="measurement-unit">{unit}</span></div>)}</div>
    <div className="preview-foot"><Check aria-hidden="true" /><span>Informações reunidas na ficha do animal</span></div>
  </div>;
}

function ArchivePreview() {
  return <div className="archive-demo"><Image src="/images/nelore.webp" alt="Fotografia do Nelore que integra os materiais visuais do projeto" fill sizes="(max-width: 760px) 100vw, 50vw" /><div className="archive-overlay" /><span className="archive-label"><LockKeyhole aria-hidden="true" /> Acervo NeloreHub</span><div className="archive-watermark"><Image src="/brand/chancela.png" alt="Chancela NeloreHub: acervo protegido, cópia e distribuição proibidas" width={960} height={960} sizes="264px" /></div><div className="archive-caption"><span>Uma raça. Muitas histórias</span><p>Chancela oficial aplicada às imagens do acervo</p></div></div>;
}

function QuizPreview() {
  const [answer, setAnswer] = useState<number | null>(null);
  const options = ["Até os pais", "Até os avós", "Até os trisavós"];
  return <div className="quiz-demo"><div className="preview-heading"><div><small>Experimente um desafio</small><h4>Até onde vai uma linhagem?</h4></div><span className="technical-tag">Quiz Nelore</span></div><p>Uma genealogia de quatro gerações permite consultar a ascendência de um exemplar até qual grupo?</p><div className="quiz-options">{options.map((option, i) => <InteractiveButton key={option} type="button" aria-pressed={answer === i} className={answer === i ? "chosen" : ""} onClick={() => setAnswer(i)}><span>{String.fromCharCode(65 + i)}</span>{option}{answer === i && (i === 2 ? <Check aria-hidden="true" /> : <X aria-hidden="true" />)}</InteractiveButton>)}</div><div className="quiz-result" role="status">{answer === null ? "Escolha uma resposta para testar seu conhecimento" : answer === 2 ? "Isso mesmo. Pais, avós, bisavós e trisavós: quatro gerações de história." : "Mais longe. Quatro gerações chegam aos trisavós. Tente novamente."}</div></div>;
}

function Showcase() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(true);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const experience = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  const change = (index: number) => {
    setActive(index);
  };

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    if (experience.current) observer.observe(experience.current);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  const advancing = playing && inView && visible && !reducedMotion;
  useEffect(() => {
    if (!advancing) return;
    const timer = window.setTimeout(() => setActive(index => (index + 1) % featureTabs.length), 5000);
    return () => window.clearTimeout(timer);
  }, [active, advancing]);

  useEffect(() => {
    // Evita qualquer opacidade reduzida no carregamento inicial da página
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !panel.current) return;
    gsap.fromTo(
      panel.current,
      { opacity: 0.55, y: 8 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power2.out", clearProps: "all", overwrite: "auto" }
    );
  }, [active]);
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = event.key === "ArrowRight" ? (i + 1) % featureTabs.length : event.key === "ArrowLeft" ? (i + featureTabs.length - 1) % featureTabs.length : event.key === "Home" ? 0 : event.key === "End" ? featureTabs.length - 1 : null;
    if (next !== null) { event.preventDefault(); change(next); document.getElementById(`feature-tab-${next}`)?.focus(); }
  };
  return <section id="plataforma" className="showcase section-light section-space">
    <div className="container">
      <div className="section-heading" data-reveal><span className="eyebrow"><span className="section-index">02</span> Dentro do NeloreHub</span><h2>Conhecer a origem.<br /><span className="muted-title">Escolher com mais critério</span></h2><p>O que antes estava espalhado em catálogos, agora se conecta em uma única plataforma.</p></div>
      <div className="feature-experience" ref={experience} data-rotation={advancing ? "running" : "paused"}>
      <div className="feature-tabs" role="tablist" aria-label="Recursos da plataforma">{featureTabs.map((tab, i) => <InteractiveButton type="button" role="tab" id={`feature-tab-${i}`} aria-controls={`feature-panel-${i}`} aria-selected={active === i} tabIndex={active === i ? 0 : -1} key={tab.title} onKeyDown={e => onTabKey(e, i)} onClick={() => change(i)}><span>{tab.number}</span>{tab.title}<ArrowUpRight aria-hidden="true" />{active === i && advancing && <span key={`progress-${active}`} className="feature-tab-progress" aria-hidden="true" />}</InteractiveButton>)}</div>
      <div className="carousel-controls"><span>{reducedMotion ? "Escolha uma aba para explorar" : playing ? "Apresentação automática · a cada 5 s" : "Apresentação pausada"}</span>{!reducedMotion && <InteractiveButton className="carousel-toggle" type="button" aria-label={playing ? "Pausar apresentação" : "Reproduzir apresentação"} onClick={() => setPlaying(value => !value)}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? "Pausar" : "Reproduzir"}</InteractiveButton>}</div>
      <div className="feature-panel" role="tabpanel" id={`feature-panel-${active}`} aria-labelledby={`feature-tab-${active}`} ref={panel} tabIndex={0}>
        <div className="feature-copy"><span className="feature-number">{featureTabs[active].number} / 04</span><h3>{featureTabs[active].description}</h3><p>{featureTabs[active].body}</p><span className="feature-detail"><span className="line-signature" />{featureTabs[active].detail}</span></div>
        <div className="feature-preview">{active === 0 ? <GenealogyPreview /> : active === 1 ? <BiometryPreview /> : active === 2 ? <ArchivePreview /> : <QuizPreview />}</div>
      </div>
      </div>
      <div className="showcase-bottom"><span>Na fazenda, no escritório ou na pista</span><span>Web · Celular · Computador<ArrowUpRight aria-hidden="true" /></span></div>
    </div>
  </section>;
}

function FeedbackDemo() {
  const [kind, setKind] = useState("Sugestão");
  return <div className="feedback-demo"><div className="feedback-top"><MessageSquare aria-hidden="true" /><span>Sua voz no NeloreHub</span><span className="founder-label">Fundador</span></div><div className="feedback-types" role="group" aria-label="Tipo de relato, demonstração">{["Bug", "Sugestão", "Feedback"].map(type => <InteractiveButton key={type} aria-pressed={kind === type} type="button" onClick={() => setKind(type)}>{type}</InteractiveButton>)}</div><div className="feedback-example"><span className="feedback-example-label">Exemplo de {kind.toLowerCase()}</span><p>{kind === "Bug" ? "Encontrei um problema ao abrir a genealogia no meu celular." : kind === "Sugestão" ? "Gostaria de ver mais exemplares da linhagem que acompanho." : "Organizar meus favoritos por objetivo de seleção facilitou a consulta."}</p></div><div className="feedback-bottom"><span>Demonstração do canal exclusivo no app</span><ArrowUpRight aria-hidden="true" /></div></div>;
}

function Offer() {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const annual = billing === "annual";
  return <section id="fundadores" className="founders section-space"><div className="container">
    <div className="founders-top" data-reveal><span className="eyebrow"><span className="section-index">03</span> O primeiro capítulo</span><span className="founder-edition">Primeiro lote · {launch.spots} vagas</span></div>
    <div className="founders-grid"><div className="founders-copy" data-reveal><h2>Alguns acompanham.<br /><span className="text-shimmer-gold">{launch.spots} ajudam a construir</span></h2><p>O NeloreHub começa com quem conhece a raça de perto. Neste primeiro lote, {launch.spots} sócios-fundadores vão usar primeiro, apontar o que precisa melhorar e participar da evolução do projeto.</p><div className="founder-benefits">{[
      ["Acesso antecipado", "Explore a plataforma antes da abertura ao público."],
      ["Acesso VIP", "Os recursos do plano VIP enquanto sua assinatura estiver ativa."],
      ["Canal direto de feedback", "Relate bugs, sugira melhorias e compartilhe sua experiência."],
      ["Atualizações contínuas", "Melhorias, novas funcionalidades e novos animais no acervo ao longo do desenvolvimento."],
      ["Selo de sócio-fundador", "Seu perfil reconhecido como parte do primeiro grupo."],
    ].map(([title, body]) => <div className="founder-benefit" key={title}><Check aria-hidden="true" /><div><h3>{title}</h3><p>{body}</p></div></div>)}</div>
    <aside className="founder-commitment" aria-label="Compromisso do sócio-fundador"><span className="eyebrow">Depois de duas semanas de acesso</span><h3>Suas primeiras impressões fazem parte</h3><p>Cada sócio-fundador deverá gravar um depoimento em vídeo com suas primeiras impressões e um feedback sobre o NeloreHub. Esse é um compromisso de quem participa deste primeiro grupo.</p></aside></div>
    <div className="offer-card" data-reveal>
      <div className="offer-card-top"><span>Plano sócio-fundador</span><span className="offer-limit">{launch.spots} vagas · 1º lote</span></div>
      <div className="billing-switch" role="group" aria-label="Periodicidade da assinatura"><InteractiveButton type="button" aria-pressed={!annual} onClick={() => setBilling("monthly")}>Mensal</InteractiveButton><InteractiveButton type="button" aria-pressed={annual} onClick={() => setBilling("annual")}>Anual</InteractiveButton></div>
      <div className={`offer-price${annual ? " is-annual" : ""}`}><span>R$</span><strong className="text-shimmer-gold">{annual ? launch.annual.monthlyEquivalent : launch.price}</strong><span className="price-period">/mês{annual && <small>equivalente</small>}</span></div>
      <span className="payment-detail">{annual ? `Assinatura anual · R$ ${launch.annual.price} cobrados por ano` : "Assinatura mensal · Acesso ao plano VIP"}</span>
      <p className="annual-saving">{annual ? `R$ ${launch.annual.savings} a menos por ano que 12 mensalidades` : `Ou R$ ${launch.annual.price}/ano no plano anual`}</p>
      <div className="offer-rule" />
      <div className="offer-summary"><span>Pré-lançamento</span><span>20.11.2026</span></div>
      <div className="offer-summary"><span>{annual ? "Total anual" : "Cobrança mensal"}</span><span>R$ {annual ? launch.annual.price : launch.price}</span></div>
      <div className="offer-summary"><span>Renovação</span><span>{annual ? "Automática, a cada ano" : "Automática, a cada mês"}</span></div>
      <p className="offer-participation">Participação inclui depoimento em vídeo após duas semanas de acesso</p>
      <a className="button button-gold checkout-button" href={annual ? launch.annual.checkout : launch.checkout} target="_blank" rel="noopener noreferrer">{annual ? "Assinar plano anual" : "Quero ser sócio-fundador"}<ArrowUpRight aria-hidden="true" /></a>
      <span className="checkout-note"><LockKeyhole aria-hidden="true" /> {annual ? "Cobrança anual" : "Cobrança mensal"} com renovação automática via Eduzz</span>
      <div className="offer-guarantee"><ShieldCheck aria-hidden="true" /><div><strong>7 dias para decidir com tranquilidade</strong><p>Garantia de satisfação após a compra</p></div></div>
      <p className="offer-fineprint">Primeiro lote com {launch.spots} vagas. A disponibilidade é confirmada no checkout. “Sócio-fundador” é um plano de acesso, sem participação societária.</p>
    </div></div>
    <div className="co-creation"><div data-reveal><span className="eyebrow">Da sua experiência para o produto</span><h3>Quem está no campo<br />tem muito a dizer</h3><p>Um problema encontrado. Um animal que precisa estar no acervo. Uma ideia para facilitar a rotina. O fundador tem um espaço dentro do aplicativo para fazer essa conversa chegar à equipe.</p><div className="evolution-note"><h4>O acervo cresce. O aplicativo também.</h4><p>O NeloreHub será atualizado continuamente. Novas funcionalidades, melhorias na experiência e novos animais cadastrados vão ampliar o que você encontra aqui. Suas sugestões ajudam a orientar os próximos passos.</p></div></div><FeedbackDemo /></div>
  </div></section>;
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return <section id="duvidas" className="faq-section section-light section-space"><div className="container faq-grid"><div className="faq-intro" data-reveal><span className="eyebrow"><span className="section-index">05</span> Antes de entrar</span><h2>Uma boa escolha<br /><span className="muted-title">começa sem dúvidas</span></h2><p>O essencial sobre o acesso, a oferta e o papel dos fundadores.</p></div><div className="faq-list">{faqs.map((faq, i) => <div className={`faq-item ${open === i ? "is-open" : ""}`} key={faq.question}><h3><InteractiveButton type="button" id={`faq-trigger-${i}`} aria-expanded={open === i} aria-controls={`faq-answer-${i}`} onClick={() => setOpen(open === i ? null : i)}>{faq.question}{open === i ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}</InteractiveButton></h3><div id={`faq-answer-${i}`} role="region" aria-labelledby={`faq-trigger-${i}`} hidden={open !== i}><p>{faq.answer}</p></div></div>)}</div></div></section>;
}

export function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuPanel = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // 1. Header entrance
      gsap.from(".site-header", {
        yPercent: -100,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
      });

      // 2. Hero entrance choreography
      const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } });

      heroTl.fromTo(
        ".hero-image img",
        { scale: 1.14, opacity: 0, filter: "grayscale(1) contrast(1.15) brightness(0.6)" },
        { scale: 1, opacity: 1, filter: "grayscale(1) contrast(1.06) brightness(0.83)", duration: 1.6 },
        0
      );

      heroTl.from(
        ".hero-kicker .line-signature",
        { scaleX: 0, transformOrigin: "left", duration: 0.8, ease: "power3.out" },
        0.15
      );

      heroTl.from(
        ".hero-kicker",
        { opacity: 0, x: -16, duration: 0.6 },
        0.25
      );

      heroTl.from(
        ".hero-title-line",
        { y: 55, opacity: 0, rotateX: 10, stagger: 0.12, duration: 0.95 },
        0.3
      );

      heroTl.from(
        ".hero-copy > p",
        { y: 24, opacity: 0, duration: 0.75 },
        0.6
      );

      heroTl.from(
        ".hero-actions > *",
        { y: 20, opacity: 0, stagger: 0.1, duration: 0.7 },
        0.72
      );

      heroTl.from(
        [".hero-image-caption", ".hero-bottom"],
        { opacity: 0, y: 15, duration: 0.7, stagger: 0.08 },
        0.85
      );

      // 3. Hero Parallax on Scroll
      gsap.to(".hero-image img", {
        yPercent: 20,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: 0.3,
        },
      });

      gsap.to(".hero-copy", {
        yPercent: -12,
        opacity: 0.1,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom 35%",
          scrub: 0.3,
        },
      });

      // 4. Launch Strip scroll reveal
      const launchTl = gsap.timeline({
        scrollTrigger: {
          trigger: ".launch-strip",
          start: "top 88%",
          once: true,
        },
      });
      launchTl.from(".launch-date", { x: -28, opacity: 0, duration: 0.7, ease: "power3.out" }, 0);
      launchTl.from(".countdown-unit", { scale: 0.82, opacity: 0, y: 14, stagger: 0.08, duration: 0.6, ease: "back.out(1.6)" }, 0.15);
      launchTl.from(".launch-spots", { x: 28, opacity: 0, duration: 0.7, ease: "power3.out" }, 0.25);

      // 5. Origin Comparison scroll reveal
      gsap.from(".origin-intro > *", {
        y: 35,
        opacity: 0,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: ".origin-intro", start: "top 85%", once: true },
      });

      gsap.from(".comparison-before", {
        x: -35,
        opacity: 0,
        duration: 0.85,
        ease: "power3.out",
        scrollTrigger: { trigger: ".comparison", start: "top 85%", once: true },
      });

      gsap.from(".comparison-after", {
        x: 35,
        opacity: 0,
        duration: 0.85,
        ease: "power3.out",
        scrollTrigger: { trigger: ".comparison", start: "top 85%", once: true },
      });

      gsap.from(".comparison li", {
        y: 16,
        opacity: 0,
        stagger: 0.05,
        duration: 0.5,
        ease: "power2.out",
        scrollTrigger: { trigger: ".comparison", start: "top 80%", once: true },
      });

      // 6. Showcase Section
      gsap.from(".showcase .section-heading > *", {
        y: 35,
        opacity: 0,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: ".showcase", start: "top 85%", once: true },
      });

      gsap.from(".feature-tabs button", {
        y: 20,
        opacity: 0,
        stagger: 0.08,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: { trigger: ".showcase", start: "top 80%", once: true },
      });

      // 7. Founders Section
      gsap.from(".founders-top > *", {
        y: 20,
        opacity: 0,
        stagger: 0.1,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: { trigger: ".founders-top", start: "top 88%", once: true },
      });

      gsap.from(".founders-copy > *", {
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: { trigger: ".founders-copy", start: "top 85%", once: true },
      });

      gsap.from(".founder-benefit", {
        x: -25,
        opacity: 0,
        stagger: 0.08,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: { trigger: ".founder-benefits", start: "top 85%", once: true },
      });

      gsap.from(".offer-card", {
        scale: 0.92,
        y: 40,
        opacity: 0,
        duration: 0.9,
        ease: "back.out(1.4)",
        scrollTrigger: { trigger: ".offer-card", start: "top 85%", once: true },
      });

      gsap.from(".co-creation > *", {
        y: 30,
        opacity: 0,
        stagger: 0.14,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: { trigger: ".co-creation", start: "top 85%", once: true },
      });

      // 8. Steps (How it works)
      gsap.from(".how-heading > *", {
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: ".how-heading", start: "top 88%", once: true },
      });

      gsap.from(".steps > li", {
        y: 40,
        opacity: 0,
        stagger: 0.14,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: ".steps", start: "top 85%", once: true },
      });

      // 9. FAQ Section
      gsap.from(".faq-intro > *", {
        y: 30,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: ".faq-section", start: "top 85%", once: true },
      });

      gsap.from(".faq-item", {
        y: 20,
        opacity: 0,
        stagger: 0.06,
        duration: 0.5,
        ease: "power2.out",
        scrollTrigger: { trigger: ".faq-list", start: "top 85%", once: true },
      });

      // 10. Final CTA & Progress bar
      gsap.from(".final-cta .container > *", {
        y: 35,
        opacity: 0,
        stagger: 0.14,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: ".final-cta", start: "top 88%", once: true },
      });

      gsap.fromTo(
        ".scroll-progress",
        { scaleX: 0 },
        { scaleX: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true } }
      );
    }, root);
    setReady(true);
    return () => { mm.revert(); window.removeEventListener("scroll", update); };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuPanel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); menuButton.current?.focus(); }
      if (event.key === "Tab") {
        const links = menuPanel.current?.querySelectorAll<HTMLElement>("a");
        const first = links?.[0];
        const last = links?.[links.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); menuButton.current?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); menuButton.current?.focus(); }
        else if (document.activeElement === menuButton.current) { event.preventDefault(); (event.shiftKey ? last : first)?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKey); };
  }, [menuOpen]);
  const closeMenu = () => setMenuOpen(false);
  return <InteractionReady.Provider value={ready}><div ref={root}>
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}><div className="container header-inner"><Brand /><nav className="desktop-nav" aria-label="Navegação principal"><a href="#plataforma">A plataforma</a><a href="#fundadores">Ser fundador</a><a href="#duvidas">Dúvidas</a></nav><a className="header-cta" href="#fundadores">Fazer parte<ArrowUpRight aria-hidden="true" /></a><InteractiveButton className="menu-button" ref={menuButton} type="button" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-controls="mobile-menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</InteractiveButton></div><div className="scroll-progress" aria-hidden="true" /></header>
    {menuOpen && <div className="mobile-menu" id="mobile-menu" ref={menuPanel} role="dialog" aria-modal="true" aria-label="Menu de navegação"><nav><a href="#plataforma" onClick={closeMenu}>A plataforma<ArrowUpRight /></a><a href="#fundadores" onClick={closeMenu}>Ser fundador<ArrowUpRight /></a><a href="#duvidas" onClick={closeMenu}>Dúvidas<ArrowUpRight /></a><a className="mobile-menu-cta" href="#fundadores" onClick={closeMenu}>Fazer parte dos {launch.spots}</a></nav><span>NeloreHub · Pré-lançamento 20.11.2026</span></div>}
    <main id="conteudo" className="relative isolate">
      <section className="hero" id="inicio" aria-labelledby="hero-title"><div className="hero-image"><Image src="/images/nelore.webp" alt="Nelore de pelagem branca em fotografia do acervo visual do projeto" fill priority sizes="(max-width: 760px) 100vw, 60vw" /><div className="hero-image-shade" /></div><div className="container hero-content"><div className="hero-copy"><div className="hero-kicker"><span className="line-signature" /> A genética conecta gerações</div><h1 id="hero-title"><span className="hero-title-line">A tradição da raça</span><span className="hero-title-line">Uma nova forma</span><span className="hero-title-line">de <span className="text-shimmer-gold">selecionar</span></span></h1><p>O acervo genético do Nelore, na palma da sua mão. Genealogia, biometria e conhecimento para quem constrói o futuro da raça.</p><div className="hero-actions"><a className="button button-gold" href="#fundadores">Quero ser sócio-fundador<ArrowUpRight aria-hidden="true" /></a><a className="hero-secondary" href="#plataforma">Conhecer a plataforma<ArrowDown aria-hidden="true" /></a></div></div><div className="hero-image-caption"><span className="caption-line" /><span>Uma história que merece<br />ser levada adiante</span></div></div><div className="container hero-bottom"><a className="scroll-cue" href="#origem"><ArrowDown aria-hidden="true" /><span>Conheça o próximo capítulo</span></a><span>Nelore PO · Brasil</span></div></section>
      <section className="launch-strip" aria-label="Informações do pré-lançamento"><div className="container launch-inner"><div className="launch-date"><span className="eyebrow">Pré-lançamento</span><time dateTime="2026-11-20">20.11<span>.2026</span></time></div><Countdown /><div className="launch-spots"><span className="text-shimmer-gold">{launch.spots}</span><p>Vagas no primeiro lote<br /><strong>Um legado em construção</strong></p></div></div></section>
      <section id="origem" className="origin section-space"><div className="container"><div className="origin-intro" data-reveal><span className="eyebrow"><span className="section-index">01</span> Da origem à próxima geração</span><h2>Décadas de seleção.<br />Informação que <span>não pode<br className="desktop-break" /> ficar pelo caminho</span></h2><p>Por trás de cada exemplar, existe uma história. Entre catálogos, PDFs e conversas, nem sempre é simples encontrar a informação que importa. O NeloreHub nasce para aproximar esses registros de quem vive a raça.</p></div><div className="comparison" data-reveal><div className="comparison-before"><span className="comparison-label">A rotina que você conhece</span><h3>A informação dispersa</h3><ul><li><Minus />Catálogos e PDFs em lugares diferentes</li><li><Minus />Genealogias difíceis de acompanhar</li><li><Minus />Consultas que interrompem a rotina</li></ul></div><div className="comparison-after"><span className="comparison-label">O próximo passo</span><h3>A seleção mais conectada</h3><ul><li><Check />Acervo reunido na palma da mão</li><li><Check />Quatro gerações em uma árvore navegável</li><li><Check />Biometria e ficha técnica do animal</li></ul><span className="comparison-arrow" aria-hidden="true"><ArrowUpRight /></span></div></div></div></section>
      <Showcase />
      <Offer />
      <section className="how-it-works" aria-label="Como se tornar sócio-fundador"><div className="container"><div className="how-heading" data-reveal><span className="eyebrow"><span className="section-index">04</span> Seu lugar nessa história</span><h2>Três passos.<br />Um novo começo</h2></div><ol className="steps"><li><span>01</span><h3>Entre pelo checkout</h3><p>Escolha R$ {launch.price}/mês ou R$ {launch.annual.price}/ano no checkout Eduzz. Confira os termos de renovação e cancelamento.</p></li><li><span>02</span><h3>Use o mesmo e-mail</h3><p>Cadastre-se no NeloreHub com o e-mail da compra para identificar seu acesso.</p></li><li><span>03</span><h3>Construa com a gente</h3><p>No acesso antecipado, explore, relate bugs e envie ideias pelo canal de fundador.</p></li></ol></div></section>
      <FAQ />
      <section className="final-cta"><div className="container"><div><span className="eyebrow">20 de novembro de 2026</span><h2>O futuro da raça tem história.<br /><span>Faça parte do primeiro capítulo</span></h2></div><a className="button button-gold" href="#fundadores">Ser um dos {launch.spots} fundadores<ArrowUpRight aria-hidden="true" /></a></div></section>
    </main>
    <footer className="footer"><div className="container"><div className="footer-top"><Brand footer /><div className="footer-links"><Image className="brand-tag" src="/brand/logo-tag.png" width={640} height={178} alt="NeloreHub" sizes="160px" /><a href={launch.app} target="_blank" rel="noopener noreferrer">Acessar o NeloreHub<ArrowUpRight aria-hidden="true" /></a></div></div><div className="footer-bottom"><span>© 2026 NeloreHub. O banco visual da raça.</span><a href="#inicio">Voltar ao topo<ArrowRight aria-hidden="true" /></a></div></div></footer>
  </div></InteractionReady.Provider>;
}
