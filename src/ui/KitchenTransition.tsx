export function KitchenTransition({ levelName }: { levelName: string }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -20,
          background: "linear-gradient(180deg, #27b3aa 0%, #16827c 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          animation: "transitionWave 540ms cubic-bezier(0.45, 0, 0.25, 1) forwards",
        }}
      >
        <div
          style={{
            padding: "8px 22px",
            borderRadius: 999,
            background: "#f6b93b",
            color: "#4a2b05",
            fontSize: 15,
            fontWeight: 800,
            boxShadow: "0 4px 0 #c98617",
          }}
        >
          LEVEL 1
        </div>
        <div
          style={{
            fontSize: 34,
            fontWeight: 800,
            color: "#ffffff",
            textShadow: "0 4px 0 rgba(10, 62, 58, 0.45)",
          }}
        >
          {levelName}
        </div>
      </div>
    </div>
  );
}
