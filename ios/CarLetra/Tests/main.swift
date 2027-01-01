// Pruebas del lector de letras; se compilan junto con Shared/LRC.swift (ver el workflow).
func check(_ condition: Bool, _ name: String) {
    guard condition else { fatalError("Falló: \(name)") }
    print("ok", name)
}

let lines = LRC.parse("""
[ar: Alguien]
[00:12.50] Primera
[01:00.00][00:20.00] Coro
[00:30.00]
sin marca
""")

check(lines.map(\.time) == [12.5, 20, 30, 60], "ordena y repite marcas")
check(lines.map(\.text) == ["Primera", "Coro", "♪", "Coro"], "texto y pausas")
check(LRC.index(at: 5, in: lines) == nil, "antes de empezar")
check(LRC.index(at: 20, in: lines) == 1, "justo en la marca")
check(LRC.index(at: 500, in: lines) == 3, "última línea")
check(LRC.parse("").isEmpty, "vacío")
