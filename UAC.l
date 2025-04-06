%{
#include "y.tab.h"
%}

%%

"yazzz"			{return print;} 
"çıkış"			{return exit_command;}
[a-zA-Z] 	{yylval.id = yytext[0]; return identifier;}
[0-9]+			{yylval.num = atoi(yytext); return number;}
[-+*/=<>:?] 			{return yytext[0];}
"şayet"			{return If;}
"son_seçenek"           {return Else;}
"çalıştır"		{return While;}
"ve"			{return AND;}
"yada"			{return OR;}
[ \t\n]				;
. 				{puts("unexpected entry");}

%%

int yywrap(void)
{
	return 1;
}
