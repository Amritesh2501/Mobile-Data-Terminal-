const INITIAL_MOCK_VEHICLES = [
    { plate: '3IPD5E58', make: 'Sunrise', owner: 'Rebecca Gurung', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Sedan' },
    { plate: '43245STB', make: 'Bati Custom', owner: 'Gillu Markhande', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Bike' },
    { plate: 'R404SSZA', make: 'Jester Custom', owner: 'Abbas Ali', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Coupe' },
    { plate: 'Z48JFB14', make: 'Vamos', owner: 'Abbas Ali', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Muscle' },
    { plate: '7152V86B', make: 'Scrap Truck', owner: 'Martin Shelby', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Truck' },
    { plate: '2V681Q1Q', make: 'Kuruma Widebody', owner: 'Martin Shelby', img: 'https://placehold.co/150x100/3b82f6/0A0A1F?text=Armored' },
];

const INITIAL_VEHICLES = [
    { id: 'LIC-XYZ789', make: 'Ford', model: 'F-150', color: 'Black', owner: 'Mitch Johnson (CID-54321)', status: 'Stolen', notes: 'Used in Felony Vandalism (RPT-2024-001). Be on the lookout.' },
    { id: 'LIC-ABC123', make: 'Toyota', model: 'Camry', color: 'Red', owner: 'Maya Chen (CID-98765)', status: 'Clear', notes: 'Vehicle cited in RPT-2024-002.' },
    { id: 'VIN-99001', make: 'Chevy', model: 'Impala', color: 'Silver', owner: 'Agency Pool', status: 'Impounded', notes: 'Impounded due to drug bust on 2024-09-01.' },
];

const INITIAL_WEAPONS = [
    { id: 'WPN-AR451', type: 'Handgun', caliber: '.45 ACP', owner: 'P. Rodriguez (Retired)', status: 'Stolen', last_seen: '2024-08-15', notes: 'Reported stolen from a residence during a B&E. Serial number filed.' },
    { id: 'WPN-SH102', type: 'Shotgun', caliber: '12 Gauge', owner: 'Agency Armory', status: 'Available', last_seen: '2024-10-01', notes: 'Standard issue patrol shotgun.' },
    { id: 'WPN-KNIFE-001', type: 'Knife', caliber: 'N/A', owner: 'Evidence Locker', status: 'Evidence', last_seen: '2024-10-27', notes: 'Recovered at scene of RPT-2024-004.' },
];
